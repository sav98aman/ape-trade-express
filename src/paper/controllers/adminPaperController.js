const express = require('express');
const router = express.Router();
const VirtualWallet = require('../models/VirtualWallet');
const Position = require('../models/Position');
const User = require('../../user/User');
const { requireAdmin } = require('../../security/jwtMiddleware');
const sequelize = require('../../config/database');

// GET /admin/paper-trading/portfolios
router.get('/portfolios', requireAdmin, async (req, res) => {
  const wallets = await VirtualWallet.findAll({
    include: [{ model: User, as: 'user', attributes: ['username'] }],
  });

  const portfolios = await Promise.all(
    wallets.map(async (w) => {
      const positions = await Position.findAll({ where: { userId: w.userId } });
      const realizedPnl = positions.reduce((sum, p) => sum + parseFloat(p.realizedPnl || 0), 0);
      const totalBalance = parseFloat(w.totalBalance);
      const usedMargin = parseFloat(w.usedMargin);

      return {
        id: w.id,
        userId: w.userId,
        username: w.user?.username || null,
        availableBalance: totalBalance - usedMargin,
        totalPnL: realizedPnl,
        realizedPnL: realizedPnl,
        unrealizedPnL: 0,
      };
    })
  );

  res.json(portfolios);
});

module.exports = router;
