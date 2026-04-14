const express = require('express');
const router = express.Router();
const leaderboardService = require('../services/leaderboardService');
const { requireAuth } = require('../../security/jwtMiddleware');

// GET /paper/leaderboard?periodType=DAILY&periodKey=2026-04-13&page=0&size=20
router.get('/', async (req, res) => {
  const { periodType = 'DAILY', periodKey, page = 0, size = 20 } = req.query;
  const key = periodKey || new Date().toISOString().split('T')[0];
  const userId = req.user?.id || null;
  const result = await leaderboardService.getLeaderboard(periodType, key, parseInt(page), parseInt(size), userId);
  res.json(result);
});

// GET /paper/leaderboard/me?periodType=DAILY&periodKey=2026-04-13
router.get('/me', requireAuth, async (req, res) => {
  const { periodType = 'DAILY', periodKey } = req.query;
  const key = periodKey || new Date().toISOString().split('T')[0];
  const entry = await leaderboardService.getMyEntry(req.user.id, periodType, key);
  res.json(entry || null);
});

module.exports = router;
