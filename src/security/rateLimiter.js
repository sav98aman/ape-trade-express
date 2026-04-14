const logger = require('../config/logger');

// Token bucket rate limiter (mirrors Bucket4j logic from Spring Boot)
// Public IPs: 15 req/min, Authenticated users: 150 req/min

const PUBLIC_LIMIT = 300;
const AUTH_LIMIT = 1000;
const WINDOW_MS = 60 * 1000; // 1 minute

const buckets = new Map(); // key -> { tokens, lastRefill }

function getBucket(key, limit) {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket) {
    bucket = { tokens: limit, lastRefill: now };
    buckets.set(key, bucket);
    return bucket;
  }

  // Greedy refill: add tokens proportional to elapsed time
  const elapsed = now - bucket.lastRefill;
  const tokensToAdd = (elapsed / WINDOW_MS) * limit;
  bucket.tokens = Math.min(limit, bucket.tokens + tokensToAdd);
  bucket.lastRefill = now;
  return bucket;
}

function rateLimitingMiddleware(req, res, next) {
  let key;
  if (req.user) {
    key = `user:${req.user.id}`;
  } else {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    key = `ip:${ip}`;
  }

  const limit = key.startsWith('user:') ? AUTH_LIMIT : PUBLIC_LIMIT;
  const bucket = getBucket(key, limit);

  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return next();
  }

  logger.warn(`Rate limit exceeded for key: ${key} on path: ${req.path}`);
  res.status(429).json({
    error: 'Too Many Requests',
    message: 'Rate limit exceeded. Please slow down.',
  });
}

module.exports = rateLimitingMiddleware;
