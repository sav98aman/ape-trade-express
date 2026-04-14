const Position = require('../models/Position');
const Trade = require('../models/Trade');
const walletService = require('./virtualWalletService');
const ltpCacheService = require('./ltpCacheService');
const { Op } = require('sequelize');

async function getSummary(userId) {
  const positions = await Position.findAll({ where: { userId } });
  const wallet = await walletService.getOrCreateWallet(userId);

  let realizedPnl = 0;
  let unrealizedPnl = 0;

  for (const pos of positions) {
    realizedPnl += parseFloat(pos.realizedPnl);

    if (parseInt(pos.netQty) !== 0) {
      const ltp = await ltpCacheService.getLtp(pos.instrumentKey);
      unrealizedPnl += pos.getUnrealizedPnl(ltp);
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tradeCount = await Trade.count({
    where: { userId, executedAt: { [Op.gte]: today } },
  });

  return {
    userId,
    totalBalance: parseFloat(wallet.totalBalance),
    usedMargin: parseFloat(wallet.usedMargin),
    availableMargin: wallet.getAvailableMargin(),
    realizedPnl,
    unrealizedPnl,
    totalPnl: realizedPnl + unrealizedPnl,
    openPositions: positions.filter((p) => parseInt(p.netQty) !== 0).length,
    todayTrades: tradeCount,
  };
}

module.exports = { getSummary };
