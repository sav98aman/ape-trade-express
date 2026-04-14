const marketQuoteStore = require('../upstoxMarketQuoteStore');
const logger = require('../../config/logger');

const moverCache = { gainers: [], losers: [] };

function refreshMovers() {
  const quotes = marketQuoteStore.getAll();
  if (!quotes || Object.keys(quotes).length === 0) {
    logger.warn('No market quotes found in memory. Skipping movers refresh.');
    return;
  }

  logger.info(`Refreshing market movers for ${Object.keys(quotes).length} symbols...`);

  const allMovers = [];
  for (const [instrumentKey, q] of Object.entries(quotes)) {
    if (q.last_price == null || q.net_change == null) continue;
    const ltp = q.last_price;
    const netChange = q.net_change;
    const prevClose = ltp - netChange;
    const pctChange = prevClose !== 0 ? Math.round((netChange / prevClose) * 10000) / 100 : 0;
    allMovers.push({
      symbol: q.symbol,
      instrumentKey,
      ltp,
      netChange,
      pctChange,
      close: prevClose,
    });
  }

  moverCache.gainers = allMovers
    .filter((m) => m.pctChange > 0)
    .sort((a, b) => b.pctChange - a.pctChange);

  moverCache.losers = allMovers
    .filter((m) => m.pctChange < 0)
    .sort((a, b) => a.pctChange - b.pctChange);

  logger.info(`Market movers refreshed: ${moverCache.gainers.length} gainers, ${moverCache.losers.length} losers.`);
}

function getMovers(type, page = 0, size = 20, sortBy = 'pctChange', order = 'desc') {
  let source = moverCache[type.toLowerCase()] || [];

  // Custom sort if not the default
  const needsResort =
    sortBy !== 'pctChange' ||
    (type === 'gainers' && order === 'asc') ||
    (type === 'losers' && order === 'desc');

  if (needsResort) {
    source = [...source].sort((a, b) => {
      const aVal = sortBy === 'ltp' ? a.ltp : a.pctChange;
      const bVal = sortBy === 'ltp' ? b.ltp : b.pctChange;
      return order === 'desc' ? bVal - aVal : aVal - bVal;
    });
  }

  return source.slice(page * size, page * size + size);
}

function getTotalCount(type) {
  return (moverCache[type.toLowerCase()] || []).length;
}

module.exports = { refreshMovers, getMovers, getTotalCount };
