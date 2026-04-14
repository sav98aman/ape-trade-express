const express = require('express');
const router = express.Router();
const marketMoverService = require('../market/upstoxMarketMoverService');
const marketInfoService = require('../market/upstoxMarketInfoService');
const marketQuoteStore = require('../upstoxMarketQuoteStore');

// GET /market/movers?type=gainers&page=0&size=20&sortBy=pctChange&order=desc
router.get('/movers', (req, res) => {
  const { type = 'gainers', page = 0, size = 20, sortBy = 'pctChange', order = 'desc' } = req.query;
  const pg = parseInt(page);
  const sz = parseInt(size);
  const content = marketMoverService.getMovers(type, pg, sz, sortBy, order);
  const total = marketMoverService.getTotalCount(type);
  res.json({ content, page: pg, size: sz, totalElements: total, totalPages: Math.ceil(total / sz) });
});

// GET /market/status
router.get('/status', (req, res) => {
  res.json({ open: marketInfoService.isMarketOpen() });
});

// GET /market/quote/full/:instrumentKey
router.get('/quote/full/:instrumentKey', (req, res) => {
  let { instrumentKey } = req.params;
  let symbol = instrumentKey;
  if (instrumentKey.includes(':')) symbol = instrumentKey.split(':')[1];

  const quote = marketQuoteStore.get(symbol);
  if (!quote) return res.status(404).json({ error: `Quote not found for symbol: ${symbol}` });
  res.json(quote);
});

module.exports = router;
