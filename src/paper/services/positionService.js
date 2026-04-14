const Position = require('../models/Position');
const Trade = require('../models/Trade');
const walletService = require('./virtualWalletService');

async function applyFill(order, executedPrice, fillQty) {
  let position = await Position.findOne({
    where: {
      userId: order.userId,
      instrumentKey: order.instrumentKey,
      productType: order.productType,
    },
  });

  if (!position) {
    position = await Position.create({
      userId: order.userId,
      instrumentKey: order.instrumentKey,
      tradingSymbol: order.tradingSymbol,
      productType: order.productType,
      lotSize: 1,
    });
  }

  if (order.transactionType === 'BUY') {
    applyBuy(position, executedPrice, fillQty);
  } else {
    applySell(position, executedPrice, fillQty);
  }

  await position.save();

  await Trade.create({
    orderId: order.id,
    userId: order.userId,
    instrumentKey: order.instrumentKey,
    tradingSymbol: order.tradingSymbol,
    transactionType: order.transactionType,
    productType: order.productType,
    quantity: fillQty,
    executedPrice,
    ltpAtFill: executedPrice,
  });
}

function applyBuy(pos, price, qty) {
  const totalOldCost = parseFloat(pos.buyAvg) * parseInt(pos.buyQty);
  const newCost = parseFloat(price) * qty;
  pos.buyQty = parseInt(pos.buyQty) + qty;
  pos.buyAvg = (totalOldCost + newCost) / pos.buyQty;

  // If position was SHORT, realize P&L
  if (parseInt(pos.netQty) < 0) {
    const coverQty = Math.min(qty, Math.abs(parseInt(pos.netQty)));
    const realized = (parseFloat(pos.sellAvg) - parseFloat(price)) * coverQty * (parseInt(pos.lotSize) || 1);
    pos.realizedPnl = parseFloat(pos.realizedPnl) + realized;
    walletService.updateBalance(pos.userId, realized).catch(() => {});
  }

  pos.netQty = parseInt(pos.netQty) + qty;
}

function applySell(pos, price, qty) {
  const totalOldRevenue = parseFloat(pos.sellAvg) * parseInt(pos.sellQty);
  const newRevenue = parseFloat(price) * qty;
  pos.sellQty = parseInt(pos.sellQty) + qty;
  pos.sellAvg = (totalOldRevenue + newRevenue) / pos.sellQty;

  // If position was LONG, realize P&L
  if (parseInt(pos.netQty) > 0) {
    const sellQty = Math.min(qty, parseInt(pos.netQty));
    const realized = (parseFloat(price) - parseFloat(pos.buyAvg)) * sellQty * (parseInt(pos.lotSize) || 1);
    pos.realizedPnl = parseFloat(pos.realizedPnl) + realized;
    walletService.updateBalance(pos.userId, realized).catch(() => {});
  }

  pos.netQty = parseInt(pos.netQty) - qty;
}

module.exports = { applyFill };
