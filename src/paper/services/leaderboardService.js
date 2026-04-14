const Position = require('../models/Position');
const LeaderboardEntry = require('../models/LeaderboardEntry');
const User = require('../../user/User');
const ltpCacheService = require('./ltpCacheService');
const { getRedisClient } = require('../../config/redis');
const logger = require('../../config/logger');
const { Op } = require('sequelize');

const LEADERBOARD_CACHE_KEY = 'leaderboard:%s:%s';

function getPeriodKeys() {
  const now = new Date();
  const today = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const week = `W${getISOWeek(now)}`;
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return { today, week, month };
}

function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

// Refreshes all leaderboard periods — called by cron every minute
async function refreshLeaderboards() {
  const { today, week, month } = getPeriodKeys();
  await refreshPeriod('DAILY', today);
  await refreshPeriod('WEEKLY', week);
  await refreshPeriod('MONTHLY', month);
  await refreshPeriod('ALL_TIME', 'ALL');
}

async function refreshPeriod(periodType, periodKey) {
  logger.info(`Refreshing ${periodType} leaderboard for key: ${periodKey}`);
  const allPositions = await Position.findAll();

  const pnlMap = {};
  for (const pos of allPositions) {
    const ltp = await ltpCacheService.getLtp(pos.instrumentKey);
    const unrealized = pos.getUnrealizedPnl(ltp);
    if (!pnlMap[pos.userId]) pnlMap[pos.userId] = [0, 0];
    pnlMap[pos.userId][0] += parseFloat(pos.realizedPnl);
    pnlMap[pos.userId][1] += unrealized;
  }

  const entries = [];
  for (const [userId, [realized, unrealized]] of Object.entries(pnlMap)) {
    const total = realized + unrealized;
    let entry = await LeaderboardEntry.findOne({
      where: { userId, periodType, periodKey },
    });
    if (!entry) {
      entry = LeaderboardEntry.build({ userId, periodType, periodKey });
    }
    entry.realizedPnl = realized;
    entry.unrealizedPnl = unrealized;
    entry.totalPnl = total;
    entries.push(entry);
  }

  entries.sort((a, b) => parseFloat(b.totalPnl) - parseFloat(a.totalPnl));
  for (let i = 0; i < entries.length; i++) {
    entries[i].leaderboardPosition = i + 1;
  }

  for (const entry of entries) await entry.save();

  // Cache top 100 in Redis
  const redisKey = `leaderboard:${periodType}:${periodKey}`;
  try {
    const redis = getRedisClient();
    const top100 = entries.slice(0, 100).map((e) => e.toJSON());
    await redis.set(redisKey, JSON.stringify(top100), 'EX', 120);
  } catch (e) {
    logger.warn(`Redis unavailable for leaderboard caching: ${redisKey}`);
  }
}

async function getLeaderboard(periodType, periodKey, page = 0, size = 20, requestUserId = null) {
  const { count, rows } = await LeaderboardEntry.findAndCountAll({
    where: { periodType, periodKey },
    include: [{ model: User, as: 'user', attributes: ['username', 'imageUrl'] }],
    order: [['leaderboard_position', 'ASC']],
    limit: size,
    offset: page * size,
  });

  const entries = rows.map((e) => ({
    userId: String(e.userId),
    userName: e.user?.username || `User#${e.userId}`,
    profilePic: e.user?.imageUrl || null,
    realizedPnl: parseFloat(e.realizedPnl),
    unrealizedPnl: parseFloat(e.unrealizedPnl),
    totalPnl: parseFloat(e.totalPnl),
    rank: e.leaderboardPosition,
    leaderboardPosition: e.leaderboardPosition,
  }));

  let myEntry = null;
  if (requestUserId) {
    const me = await LeaderboardEntry.findOne({
      where: { userId: requestUserId, periodType, periodKey },
      include: [{ model: User, as: 'user', attributes: ['username', 'imageUrl'] }],
    });
    if (me) {
      myEntry = {
        userId: String(me.userId),
        userName: me.user?.username || `User#${me.userId}`,
        profilePic: me.user?.imageUrl || null,
        realizedPnl: parseFloat(me.realizedPnl),
        unrealizedPnl: parseFloat(me.unrealizedPnl),
        totalPnl: parseFloat(me.totalPnl),
        rank: me.leaderboardPosition,
        leaderboardPosition: me.leaderboardPosition,
      };
    }
  }

  return {
    periodType,
    periodKey,
    entries,
    myEntry,
    totalElements: count,
    totalPages: Math.ceil(count / size),
    currentPage: page,
  };
}

async function getMyEntry(userId, periodType, periodKey) {
  return LeaderboardEntry.findOne({ where: { userId, periodType, periodKey } });
}

module.exports = { refreshLeaderboards, getLeaderboard, getMyEntry };
