const axios = require('axios');
const ltpCacheService = require('../../paper/services/ltpCacheService');
const marketQuoteStore = require('../upstoxMarketQuoteStore');
const logger = require('../../config/logger');

const ACCESS_TOKEN = () => process.env.UPSTOX_ACCESS_TOKEN || '';
const BATCH_SIZE = 500;

let _tokenInvalid = false; // cached flag to avoid hammering after first 401

async function syncFullMarketQuotes(symbols) {
  const fullLtpMap = {};
  if (!symbols) return fullLtpMap;
  const token = ACCESS_TOKEN();
  if (!token || token === 'your-upstox-access-token') return fullLtpMap;

  const symbolArray = symbols.split(',').filter(Boolean);
  for (let i = 0; i < symbolArray.length; i += BATCH_SIZE) {
    const batch = symbolArray.slice(i, i + BATCH_SIZE).join(',');
    const batchResult = await syncBatch(batch);
    Object.assign(fullLtpMap, batchResult);
  }
  return fullLtpMap;
}

async function syncBatch(symbols) {
  const ltpUpdateMap = {};
  try {
    const response = await axios.get('https://api.upstox.com/v2/market-quote/quotes', {
      params: { instrument_key: symbols },
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN()}`,
        Accept: 'application/json',
        'Api-Version': '2.0',
      },
      timeout: 8000,
    });

    const data = response.data && response.data.data;
    if (data) {
      for (const [key, quote] of Object.entries(data)) {
        const tradingSymbol = quote.symbol;
        if (tradingSymbol) {
          marketQuoteStore.update(tradingSymbol, quote);
        }
        if (quote.last_price != null) {
          ltpUpdateMap[key] = quote.last_price;
        }
      }
      await ltpCacheService.updateBatch(ltpUpdateMap);
      logger.info(`Successfully updated ${Object.keys(data).length} market quotes in this batch.`);
    }
  } catch (e) {
    logger.error(`Exception during market quote sync: ${e.message}`);
  }
  return ltpUpdateMap;
}

module.exports = { syncFullMarketQuotes };
