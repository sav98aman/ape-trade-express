const express = require('express');
const router = express.Router();
const ltpCacheService = require('../services/ltpCacheService');
const marketMoverService = require('../../upstox/market/upstoxMarketMoverService');
const marketQuoteStore = require('../../upstox/upstoxMarketQuoteStore');
const upstoxHistoryService = require('../../upstox/history/upstoxHistoryService');
const { requireAuth } = require('../../security/jwtMiddleware');

// GET /paper/ltp?instrumentKey=
router.get('/ltp', requireAuth, async (req, res) => {
  const { instrumentKey } = req.query;
  if (!instrumentKey) return res.status(400).json({ error: 'instrumentKey is required' });
  const ltp = await ltpCacheService.getLtp(instrumentKey);
  res.json(ltp);
});

// GET /paper/quotes/bulk?keys[]=NSE_EQ|INE001A01036&keys[]=...
router.get('/quotes/bulk', requireAuth, async (req, res) => {
  let keys = req.query.keys;
  if (!keys) return res.json({});
  if (!Array.isArray(keys)) keys = [keys];

  const result = {};
  for (const key of keys) {
    const symbol = key.includes(':') ? key.split(':')[1] : (key.includes('|') ? key.split('|')[1] : key);
    const quote = marketQuoteStore.get(symbol);
    if (quote) {
      const ltp = quote.last_price || 0;
      const netChange = quote.net_change || 0;
      const prevClose = ltp - netChange;
      const changePct = prevClose !== 0 ? (netChange / prevClose) * 100 : 0;
      result[key] = { ltp, changePct: Math.round(changePct * 100) / 100 };
    } else {
      const ltp = await ltpCacheService.getLtp(key);
      result[key] = { ltp, changePct: 0 };
    }
  }
  res.json(result);
});

// GET /paper/instruments/movers?type=gainers|losers&page=0&size=10
router.get('/instruments/movers', (req, res) => {
  const { type = 'gainers', page = 0, size = 10, sortBy = 'pctChange', order = 'desc' } = req.query;
  const pg = parseInt(page);
  const sz = parseInt(size);
  const content = marketMoverService.getMovers(type, pg, sz, sortBy, order);
  const total = marketMoverService.getTotalCount(type);
  res.json({ content, page: pg, size: sz, totalElements: total, totalPages: Math.ceil(total / sz) });
});

// GET /paper/analysis?instrumentKey=
router.get('/analysis', requireAuth, async (req, res) => {
  const { instrumentKey } = req.query;
  if (!instrumentKey) return res.status(400).json({ error: 'instrumentKey is required' });

  try {
    const ltp = await ltpCacheService.getLtp(instrumentKey);
    const symbol = instrumentKey.includes('|') ? instrumentKey.split('|')[1] : instrumentKey;
    const quote = marketQuoteStore.get(symbol);

    // Fetch recent candles for basic analysis
    const toDate = todayIST();
    const fromDate = daysAgo(30);
    const candles = await upstoxHistoryService.getCandles(instrumentKey, 'day', 1, fromDate, toDate);

    let sma20 = null, sma50 = null, rsi = null;
    if (candles.length >= 20) {
      const closes = candles.slice(0, 20).map((c) => parseFloat(c[4]));
      sma20 = closes.reduce((a, b) => a + b, 0) / closes.length;
    }
    if (candles.length >= 50) {
      const closes = candles.slice(0, 50).map((c) => parseFloat(c[4]));
      sma50 = closes.reduce((a, b) => a + b, 0) / closes.length;
    }
    if (candles.length >= 15) {
      rsi = computeRsi(candles.slice(0, 15).map((c) => parseFloat(c[4])).reverse());
    }

    res.json({
      instrumentKey,
      ltp,
      open: quote?.ohlc?.open || null,
      high: quote?.ohlc?.high || null,
      low: quote?.ohlc?.low || null,
      close: quote?.ohlc?.close || null,
      volume: quote?.volume || null,
      sma20: sma20 ? Math.round(sma20 * 100) / 100 : null,
      sma50: sma50 ? Math.round(sma50 * 100) / 100 : null,
      rsi: rsi ? Math.round(rsi * 100) / 100 : null,
    });
  } catch (e) {
    res.json({ instrumentKey, ltp: 0 });
  }
});

// GET /paper/market-depth?symbol=NSE_EQ|INE001A01036
router.get('/market-depth', requireAuth, async (req, res) => {
  const { symbol } = req.query;
  if (!symbol) return res.status(400).json({ error: 'symbol is required' });

  const tradingSymbol = symbol.includes('|') ? symbol.split('|')[1] : symbol;
  const quote = marketQuoteStore.get(tradingSymbol);

  if (!quote || !quote.depth) {
    return res.json({
      data: {
        [symbol]: {
          buy: [], sell: [], totalBuy: 0, totalSell: 0,
        },
      },
    });
  }

  const depth = quote.depth;
  const buy = (depth.buy || []).map((b) => ({ price: b.price, quantity: b.quantity, orders: b.orders }));
  const sell = (depth.sell || []).map((s) => ({ price: s.price, quantity: s.quantity, orders: s.orders }));
  const totalBuy = buy.reduce((sum, b) => sum + (b.quantity || 0), 0);
  const totalSell = sell.reduce((sum, s) => sum + (s.quantity || 0), 0);

  res.json({
    data: {
      [symbol]: { buy, sell, totalBuy, totalSell },
    },
  });
});

function todayIST() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().split('T')[0];
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function computeRsi(closes, period = 14) {
  if (closes.length < period + 1) return null;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

module.exports = router;
