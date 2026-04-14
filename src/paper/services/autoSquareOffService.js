const Position = require('../models/Position');
const orderService = require('./orderService');
const instrumentDataMap = require('../../upstox/upstoxInstrumentDataMap');
const logger = require('../../config/logger');

// MIS auto square-off at 3:20 PM IST on weekdays — scheduled via node-cron
async function squareOffMisPositions() {
  logger.info('Starting MIS auto square-off at 3:20 PM IST');
  const misPositions = await Position.findAll({
    where: { productType: 'MIS' },
  }).then((positions) => positions.filter((p) => parseInt(p.netQty) !== 0));

  for (const pos of misPositions) {
    try {
      const type = parseInt(pos.netQty) > 0 ? 'SELL' : 'BUY';
      await orderService.placeOrder(pos.userId, {
        instrumentKey: pos.instrumentKey,
        transactionType: type,
        productType: 'MIS',
        orderType: 'MARKET',
        quantity: Math.abs(parseInt(pos.netQty)),
        price: 0,
        tag: 'AUTO_SQUARE_OFF_MIS',
      });
      logger.info(`Auto square-off order placed for MIS position: userId=${pos.userId}, symbol=${pos.tradingSymbol}, qty=${Math.abs(parseInt(pos.netQty))}`);
    } catch (e) {
      logger.error(`Failed to auto square-off MIS position for user ${pos.userId}: ${e.message}`);
    }
  }
}

// F&O expiry square-off — runs daily at 3:25 PM IST
async function squareOffExpiringPositions() {
  const today = new Date().toISOString().split('T')[0];
  logger.info(`Starting F&O expiry square-off check for date: ${today}`);

  const openPositions = await Position.findAll({
    where: { productType: 'NRML' },
  }).then((positions) => positions.filter((p) => parseInt(p.netQty) !== 0));

  for (const pos of openPositions) {
    try {
      const instrument = instrumentDataMap.getBySymbol(pos.tradingSymbol);
      if (instrument && instrument.expiry) {
        const expiryStr = String(instrument.expiry);
        if (expiryStr.startsWith(today)) {
          await squareOff(pos, 'EXPIRY_SQUARE_OFF');
        }
      }
    } catch (e) {
      logger.error(`Error checking expiry for position ${pos.id}: ${e.message}`);
    }
  }
}

async function squareOff(pos, tag) {
  const type = parseInt(pos.netQty) > 0 ? 'SELL' : 'BUY';
  await orderService.placeOrder(pos.userId, {
    instrumentKey: pos.instrumentKey,
    transactionType: type,
    productType: pos.productType,
    orderType: 'MARKET',
    quantity: Math.abs(parseInt(pos.netQty)),
    price: 0,
    tag,
  });
  logger.info(`Auto square-off order placed (${tag}) for userId=${pos.userId}, symbol=${pos.tradingSymbol}`);
}

module.exports = { squareOffMisPositions, squareOffExpiringPositions };
