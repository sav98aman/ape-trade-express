const cron = require('node-cron');
const instrumentsDownloadService = require('./instrument/upstoxInstrumentsDownloadService');
const fullMarketQuoteService = require('./fullMarketQuote/upstoxFullMarketQuoteService');
const instrumentDataMap = require('./upstoxInstrumentDataMap');
const marketMoverService = require('./market/upstoxMarketMoverService');
const marketInfoService = require('./market/upstoxMarketInfoService');
const executionEngine = require('../paper/services/executionEngine');
const ltpCacheService = require('../paper/services/ltpCacheService');
const logger = require('../config/logger');

async function onStartUp() {
  logger.info('Server started. Initializing Upstox data sync...');
  try {
    const today = new Date().toISOString().split('T')[0];
    await marketInfoService.refreshHolidays();
    await marketInfoService.refreshTimings(today);
    await forceSyncAll();
  } catch (e) {
    logger.error(`Initial data sync on start-up failed: ${e.message}`);
  }
}

// Daily instrument update at 8:30 AM IST Mon–Fri
cron.schedule('30 8 * * 1-5', async () => {
  logger.info('Starting daily Upstox instrument update...');
  try {
    await instrumentsDownloadService.load();
    logger.info('Daily instrument update completed.');
  } catch (e) {
    logger.error(`Failed to update instruments during daily schedule: ${e.message}`);
  }
}, { timezone: 'Asia/Kolkata' });

// Daily market info update at 9:00 AM IST
cron.schedule('0 9 * * *', async () => {
  logger.info('Starting daily market info update...');
  try {
    const today = new Date().toISOString().split('T')[0];
    await marketInfoService.refreshHolidays();
    await marketInfoService.refreshTimings(today);
  } catch (e) {
    logger.error(`Failed to update market info: ${e.message}`);
  }
}, { timezone: 'Asia/Kolkata' });

// Periodic market quote update every 30 seconds
setInterval(async () => {
  logger.info('Starting periodic market quote update...');
  await syncAll();
}, 30 * 1000);

// Leaderboard refresh every 1 minute
cron.schedule('* * * * *', async () => {
  const leaderboardService = require('../paper/services/leaderboardService');
  try {
    await leaderboardService.refreshLeaderboards();
  } catch (e) {
    logger.error(`Leaderboard refresh failed: ${e.message}`);
  }
});

// MIS Auto Square-off at 3:20 PM IST Mon–Fri
cron.schedule('20 15 * * 1-5', async () => {
  const autoSquareOff = require('../paper/services/autoSquareOffService');
  await autoSquareOff.squareOffMisPositions();
}, { timezone: 'Asia/Kolkata' });

// F&O Expiry Square-off at 3:25 PM IST Mon–Fri
cron.schedule('25 15 * * 1-5', async () => {
  const autoSquareOff = require('../paper/services/autoSquareOffService');
  await autoSquareOff.squareOffExpiringPositions();
}, { timezone: 'Asia/Kolkata' });

async function forceSyncAll() {
  logger.info('Force syncing all Upstox data (instruments + quotes)...');
  try {
    await instrumentsDownloadService.load();
    await syncAll();
    logger.info('Force sync completed successfully.');
  } catch (e) {
    logger.error(`Force sync failed: ${e.message}`);
    throw e;
  }
}

async function syncAll() {
  const allKeys = instrumentDataMap.getAllInstrumentKeys();
  if (!allKeys) return;

  let ltpMap = await fullMarketQuoteService.syncFullMarketQuotes(allKeys);

  if (!ltpMap || Object.keys(ltpMap).length === 0) {
    logger.debug('Live quotes empty, fetching from cache for paper trading execution.');
    ltpMap = {};
    for (const key of allKeys.split(',')) {
      const cached = await ltpCacheService.getLtp(key);
      if (cached && cached > 0) ltpMap[key] = cached;
    }
  }

  await executionEngine.processTick(ltpMap);
  marketMoverService.refreshMovers();
}

module.exports = { onStartUp, forceSyncAll };
