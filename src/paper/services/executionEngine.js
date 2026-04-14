const { Op } = require('sequelize');
const Order = require('../models/Order');
const positionService = require('./positionService');
const logger = require('../../config/logger');

// Core matching engine — mirrors ExecutionEngine.java
async function processTick(ltpMap) {
  const openOrders = await Order.findAll({
    where: { status: { [Op.in]: ['OPEN', 'PARTIALLY_FILLED', 'PENDING'] } },
  });

  for (const order of openOrders) {
    const ltp = ltpMap[order.instrumentKey];
    if (!ltp || ltp === 0) continue;

    try {
      await processSingleOrder(order, ltp);
    } catch (e) {
      logger.error(`Failed to process order ${order.id}: ${e.message}`);
    }
  }
}

async function processSingleOrder(order, ltp) {
  let shouldFill = false;
  let fillPrice = ltp;

  switch (order.orderType) {
    case 'MARKET':
      shouldFill = true;
      fillPrice = ltp;
      break;

    case 'LIMIT':
      if (order.transactionType === 'BUY') {
        shouldFill = ltp <= parseFloat(order.price);
      } else {
        shouldFill = ltp >= parseFloat(order.price);
      }
      fillPrice = parseFloat(order.price);
      break;

    case 'SL':
      if (isTriggered(order, ltp)) {
        if (order.transactionType === 'BUY') {
          shouldFill = ltp <= parseFloat(order.price);
        } else {
          shouldFill = ltp >= parseFloat(order.price);
        }
        fillPrice = parseFloat(order.price);
      }
      break;

    case 'SL_M':
      if (isTriggered(order, ltp)) {
        shouldFill = true;
        fillPrice = ltp;
      }
      break;
  }

  if (shouldFill) {
    await fillOrder(order, fillPrice, order.pendingQuantity);
  }
}

function isTriggered(order, ltp) {
  if (order.transactionType === 'BUY') {
    return ltp >= parseFloat(order.triggerPrice);
  } else {
    return ltp <= parseFloat(order.triggerPrice);
  }
}

async function fillOrder(order, fillPrice, fillQty) {
  order.filledQuantity = parseInt(order.filledQuantity) + fillQty;
  order.pendingQuantity = parseInt(order.pendingQuantity) - fillQty;
  order.averagePrice = fillPrice;
  order.status = order.pendingQuantity === 0 ? 'FILLED' : 'PARTIALLY_FILLED';
  order.filledAt = new Date();
  await order.save();

  await positionService.applyFill(order, fillPrice, fillQty);

  logger.info(`PAPER ORDER FILLED: orderId=${order.id} symbol=${order.tradingSymbol} qty=${fillQty} at price=${fillPrice}`);
}

module.exports = { processTick };
