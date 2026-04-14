const axios = require('axios');
const logger = require('../../config/logger');

const ACCESS_TOKEN = () => process.env.UPSTOX_ACCESS_TOKEN || '';

async function getLastClosePrice(instrumentKey) {
  logger.info(`Attempting historical fallback price fetch for ${instrumentKey}`);
  const to = todayIST();
  const from = daysAgo(7);

  try {
    const candles = await fetchHistoricalData(instrumentKey, 'day', to, from);
    if (candles && candles.length > 0) return parseFloat(candles[0][4]);

    const intraday = await fetchIntradayData(instrumentKey, '1minute');
    if (intraday && intraday.length > 0) return parseFloat(intraday[0][4]);
  } catch (e) {
    logger.error(`Failed to fetch historical fallback price for ${instrumentKey}: ${e.message}`);
  }
  return 0;
}

async function getCandles(instrumentKey, unit, interval, fromDate, toDate) {
  const candleMap = new Map();

  try {
    let apiInterval;
    if (unit === 'minute') {
      if (interval === 30 || interval === 1) apiInterval = `${interval}minute`;
      else apiInterval = '1minute';
    } else {
      apiInterval = unit === 'day' ? 'day' : `${interval}${unit}`;
    }

    const historical = await fetchHistoricalData(instrumentKey, apiInterval, toDate, fromDate);
    for (const candle of historical) {
      if (candle && candle.length > 0) candleMap.set(candle[0], candle);
    }

    const today = todayIST();
    if (toDate >= today && isTradingDay(new Date())) {
      const intraday = await fetchIntradayData(instrumentKey, apiInterval);
      for (const candle of intraday) {
        if (candle && candle.length > 0) candleMap.set(candle[0], candle);
      }
    }

    let result = Array.from(candleMap.values());
    if (unit === 'minute' && interval > 1 && interval !== 30) {
      result = aggregateCandles(result, interval);
    } else {
      result.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    }

    logger.info(`Total unique candles: ${result.length}`);
    return result;
  } catch (e) {
    logger.error(`Error fetching/combining candle data: ${e.message}`);
    return [];
  }
}

function aggregateCandles(candles, intervalMins) {
  if (!candles || candles.length === 0) return [];

  const sorted = [...candles].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const aggregated = [];
  let current = null;
  let blockStart = null;

  for (const candle of sorted) {
    const tsStr = String(candle[0]);
    let dt;
    try { dt = new Date(tsStr); } catch { continue; }

    const adjustedMinute = Math.floor(dt.getMinutes() / intervalMins) * intervalMins;
    const blockStartKey = new Date(dt);
    blockStartKey.setMinutes(adjustedMinute, 0, 0);
    const blockKey = blockStartKey.toISOString();

    if (!current || blockKey !== blockStart) {
      if (current) aggregated.push(current);
      blockStart = blockKey;
      current = [...candle];
      current[0] = blockStartKey.toISOString();
    } else {
      current[2] = Math.max(parseFloat(current[2]), parseFloat(candle[2])); // high
      current[3] = Math.min(parseFloat(current[3]), parseFloat(candle[3])); // low
      current[4] = parseFloat(candle[4]);                                     // close
      current[5] = parseInt(current[5]) + parseInt(candle[5]);               // volume
      current[6] = candle[6];                                                 // OI
    }
  }
  if (current) aggregated.push(current);
  aggregated.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  return aggregated;
}

async function fetchHistoricalData(key, interval, toDate, fromDate) {
  try {
    const url = `https://api.upstox.com/v2/historical-candle/${encodeURIComponent(key)}/${interval}/${toDate}/${fromDate}`;
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${ACCESS_TOKEN()}`, Accept: 'application/json' },
    });
    return response.data?.data?.candles || [];
  } catch (e) {
    logger.error(`API error in historical candle fetch: ${e.message}`);
    return [];
  }
}

async function fetchIntradayData(key, interval) {
  try {
    const url = `https://api.upstox.com/v2/historical-candle/intraday/${encodeURIComponent(key)}/${interval}`;
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${ACCESS_TOKEN()}`, Accept: 'application/json' },
    });
    return response.data?.data?.candles || [];
  } catch (e) {
    logger.error(`API error in intraday candle fetch: ${e.message}`);
    return [];
  }
}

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

function isTradingDay(date) {
  const day = date.getDay();
  return day !== 0 && day !== 6;
}

module.exports = { getLastClosePrice, getCandles };
