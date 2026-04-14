const ltpCacheService = require('./ltpCacheService');
const upstoxHistoryService = require('../../upstox/history/upstoxHistoryService');

// MIS leverage multipliers — mirrors MarginService.java
const MIS_LEVERAGE = {
  NSE_EQ: 5,
  BSE_EQ: 5,
  NSE_FO: 1,
  MCX: 2,
};

async function calculateMargin(instrumentKey, productType, orderType, quantity, limitPrice, lotSize) {
  let ltp = await ltpCacheService.getLtp(instrumentKey);

  if (!ltp || ltp <= 0) {
    ltp = await upstoxHistoryService.getLastClosePrice(instrumentKey);
  }

  const effectivePrice =
    orderType === 'MARKET' || !limitPrice || limitPrice <= 0 ? ltp : parseFloat(limitPrice);

  if (!effectivePrice || effectivePrice <= 0) {
    throw new Error(
      `Price not available for margin calculation of ${instrumentKey}. Please try specifying a Limit Price.`
    );
  }

  const orderValue = effectivePrice * quantity * (lotSize || 1);

  if (productType === 'MIS') {
    const exchangePrefix = instrumentKey.includes('|') ? instrumentKey.split('|')[0] : 'NSE_EQ';
    const leverage = MIS_LEVERAGE[exchangePrefix] || 1;
    return Math.ceil((orderValue / leverage) * 100) / 100;
  }

  return orderValue;
}

module.exports = { calculateMargin };
