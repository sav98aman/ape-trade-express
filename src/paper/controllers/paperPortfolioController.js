const express = require('express');
const router = express.Router();
const portfolioService = require('../services/portfolioService');
const Position = require('../models/Position');
const Trade = require('../models/Trade');
const { requireAuth } = require('../../security/jwtMiddleware');

function formatPosition(p) {
  return {
    id: p.id,
    userId: p.userId,
    instrumentKey: p.instrumentKey,
    tradingSymbol: p.tradingSymbol,
    productType: p.productType,
    netQty: p.netQty,
    buyQty: p.buyQty,
    sellQty: p.sellQty,
    buyAvg: parseFloat(p.buyAvg),
    sellAvg: parseFloat(p.sellAvg),
    realizedPnl: parseFloat(p.realizedPnl),
    lastLtp: parseFloat(p.lastLtp),
    lotSize: p.lotSize,
    updatedAt: p.updatedAt,
  };
}

function formatTrade(t) {
  return {
    id: t.id,
    userId: t.userId,
    instrumentKey: t.instrumentKey,
    tradingSymbol: t.tradingSymbol,
    transactionType: t.transactionType,
    productType: t.productType,
    quantity: t.quantity,
    price: parseFloat(t.price),
    pnl: t.pnl != null ? parseFloat(t.pnl) : null,
    executedAt: t.executedAt,
  };
}

// GET /paper/portfolio/summary
router.get('/summary', requireAuth, async (req, res) => {
  const summary = await portfolioService.getSummary(req.user.id);
  res.json(summary);
});

// GET /paper/portfolio/positions
router.get('/positions', requireAuth, async (req, res) => {
  const positions = await Position.findAll({ where: { userId: req.user.id } });
  res.json(positions.map(formatPosition));
});

// GET /paper/portfolio/trades
router.get('/trades', requireAuth, async (req, res) => {
  const trades = await Trade.findAll({
    where: { userId: req.user.id },
    order: [['executed_at', 'DESC']],
  });
  res.json(trades.map(formatTrade));
});

module.exports = router;
