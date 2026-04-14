const axios = require('axios');
const zlib = require('zlib');
const instrumentDataMap = require('../upstoxInstrumentDataMap');
const logger = require('../../config/logger');

const NSE_JSON_URL = 'https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz';

async function load() {
  logger.info('[InstrumentStore] Downloading NSE instrument data...');
  try {
    const response = await axios.get(NSE_JSON_URL, {
      responseType: 'arraybuffer',
      headers: { 'Accept-Encoding': 'gzip', 'User-Agent': 'Mozilla/5.0' },
    });

    logger.info(`Status: ${response.status}`);

    // Decompress gzip
    const decompressed = zlib.gunzipSync(Buffer.from(response.data));
    const allInstruments = JSON.parse(decompressed.toString('utf-8'));

    // Filter NSE EQ only — mirrors Spring Boot filter
    const filtered = allInstruments.filter(
      (e) =>
        e.exchange && e.exchange.toUpperCase() === 'NSE' &&
        e.instrument_type && e.instrument_type.toUpperCase() === 'EQ'
    ).map((e) => ({
      tradingSymbol: e.trading_symbol,
      name: e.name,
      instrumentKey: e.instrument_key,
      exchange: e.exchange,
      instrumentType: e.instrument_type,
      lotSize: e.lot_size || 1,
      expiry: e.expiry || null,
    }));

    instrumentDataMap.updateInstruments(filtered);
    logger.info(`Total instruments loaded: ${Object.keys(instrumentDataMap.getAll()).length}`);
  } catch (e) {
    throw new Error(`[InstrumentStore] Failed to load: ${e.message}`);
  }
}

module.exports = { load };
