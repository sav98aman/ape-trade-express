const { getRedisClient } = require('../../config/redis');
const logger = require('../../config/logger');

const PREFIX = 'ltp:';
const TTL_SECONDS = 5 * 60; // 5 minutes
const inMemoryFallback = new Map();

async function getLtp(instrumentKey) {
  try {
    const redis = getRedisClient();
    const val = await redis.get(PREFIX + instrumentKey);
    if (val !== null) {
      const ltp = parseFloat(val);
      inMemoryFallback.set(instrumentKey, ltp);
      return ltp;
    }
  } catch (e) {
    logger.warn(`Redis unavailable for LTP lookup of ${instrumentKey}. Falling back to in-memory cache.`);
  }
  return inMemoryFallback.get(instrumentKey) || 0;
}

async function updateBatch(ltpMap) {
  const redis = getRedisClient();
  for (const [key, ltp] of Object.entries(ltpMap)) {
    if (ltp != null) {
      inMemoryFallback.set(key, parseFloat(ltp));
      try {
        await redis.set(PREFIX + key, String(ltp), 'EX', TTL_SECONDS);
      } catch (e) {
        logger.warn(`Redis unavailable for LTP update of ${key}.`);
      }
    }
  }
}

module.exports = { getLtp, updateBatch };
