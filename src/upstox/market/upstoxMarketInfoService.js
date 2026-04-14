const axios = require('axios');
const logger = require('../../config/logger');

const ACCESS_TOKEN = () => process.env.UPSTOX_ACCESS_TOKEN || '';
const IST_OFFSET = 5.5 * 60 * 60 * 1000; // 5:30 hours in ms

const tradingHolidays = new Set();
let nseStartTime = 0;
let nseEndTime = 0;

async function refreshHolidays() {
  logger.info('Refreshing market holidays from Upstox...');
  try {
    const response = await axios.get('https://api.upstox.com/v2/market/holidays', {
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN()}`,
        Accept: 'application/json',
        'Api-Version': '2.0',
      },
    });
    const data = response.data && response.data.data;
    if (data) {
      tradingHolidays.clear();
      for (const holiday of data) {
        if (holiday.holiday_type === 'TRADING_HOLIDAY' || holiday.holidayType === 'TRADING_HOLIDAY') {
          const dateStr = String(holiday.date || holiday.holidayDate || '');
          tradingHolidays.add(dateStr.split('T')[0]);
        }
      }
      logger.info(`Loaded ${tradingHolidays.size} trading holidays.`);
    }
  } catch (e) {
    logger.error(`Failed to fetch holidays from Upstox: ${e.message}`);
  }
}

async function refreshTimings(dateStr) {
  logger.info(`Refreshing market timings for ${dateStr}...`);
  try {
    const response = await axios.get(`https://api.upstox.com/v2/market/timings/${dateStr}`, {
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN()}`,
        Accept: 'application/json',
        'Api-Version': '2.0',
      },
    });
    const data = response.data && response.data.data;
    if (data) {
      const nseTiming = data.find(
        (t) => (t.exchange || '').toUpperCase() === 'NSE'
      );
      if (nseTiming) {
        nseStartTime = nseTiming.start_time || nseTiming.startTime || 0;
        nseEndTime = nseTiming.end_time || nseTiming.endTime || 0;
        logger.info(`NSE Timings for ${dateStr}: ${nseStartTime} to ${nseEndTime}`);
      } else {
        logger.warn(`NSE timings not found for date ${dateStr}.`);
        resetTimings();
      }
    }
  } catch (e) {
    logger.warn(`Failed to fetch timings for ${dateStr}: ${e.message}.`);
    resetTimings();
  }
}

function resetTimings() {
  nseStartTime = 0;
  nseEndTime = 0;
}

function isMarketOpen() {
  const now = new Date();
  const istNow = new Date(now.getTime() + IST_OFFSET);
  const todayStr = istNow.toISOString().split('T')[0];

  if (tradingHolidays.has(todayStr)) return false;

  if (nseStartTime > 0 && nseEndTime > 0) {
    const ts = Date.now();
    return ts >= nseStartTime && ts <= nseEndTime;
  }

  // Fallback: basic weekday + time check (9:15–15:30 IST)
  const day = istNow.getUTCDay();
  if (day === 0 || day === 6) return false;

  const h = istNow.getUTCHours();
  const m = istNow.getUTCMinutes();
  const minsSinceMidnight = h * 60 + m;
  return minsSinceMidnight >= 9 * 60 + 15 && minsSinceMidnight <= 15 * 60 + 30;
}

module.exports = { refreshHolidays, refreshTimings, isMarketOpen };
