const express = require('express');
const router = express.Router();
const symbolService = require('../symbolService');

// GET /symbols?page=0&size=10&sortBy=symbol&sortDirection=asc
router.get('/', (req, res) => {
  const { page = 0, size = 10, sortBy = 'symbol', sortDirection = 'asc' } = req.query;
  const result = symbolService.getCompleteSymbols(parseInt(page), parseInt(size), sortBy, sortDirection);
  res.json(result);
});

// GET /symbols/search?query=RELIANCE
router.get('/search', (req, res) => {
  const { query } = req.query;
  if (!query) return res.status(400).json({ error: 'query param required' });
  res.json(symbolService.searchSymbols(query, 10));
});

// GET /symbols/:symbol
router.get('/:symbol', (req, res) => {
  const dto = symbolService.getSymbolDetails(req.params.symbol);
  if (!dto) return res.status(404).json({ error: 'Symbol not found' });
  res.json(dto);
});

module.exports = router;
