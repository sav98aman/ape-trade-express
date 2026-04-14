const express = require('express');
const router = express.Router();
const upstoxScheduler = require('../upstoxScheduler');
const instrumentDataMap = require('../upstoxInstrumentDataMap');
const { requireAdmin } = require('../../security/jwtMiddleware');
const logger = require('../../config/logger');

// GET /admin/upstox/status
router.get('/status', requireAdmin, (req, res) => {
  const allKeys = instrumentDataMap.getAllInstrumentKeys();
  const totalInstruments = allKeys ? allKeys.split(',').filter(Boolean).length : 0;
  const hasToken = !!(process.env.UPSTOX_ACCESS_TOKEN);
  res.json({
    connected: hasToken,
    subscribedCount: totalInstruments,
    totalInstruments,
  });
});

// POST /admin/upstox/token  — update access token
router.post('/token', requireAdmin, (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'token is required' });
  process.env.UPSTOX_ACCESS_TOKEN = token;
  logger.info('Upstox access token updated via admin API.');
  res.json({ message: 'Token updated successfully.' });
});

// POST /admin/upstox/reconnect  — force re-sync
router.post('/reconnect', requireAdmin, async (req, res) => {
  try {
    await upstoxScheduler.forceSyncAll();
    res.json({ message: 'Reconnected and synced successfully.' });
  } catch (e) {
    logger.error(`Reconnect failed: ${e.message}`);
    res.status(500).json({ error: e.message });
  }
});

// POST /admin/upstox/sync  — force re-sync instruments + quotes
router.post('/sync', requireAdmin, async (req, res) => {
  try {
    await upstoxScheduler.forceSyncAll();
    res.json({ message: 'Force sync completed successfully.' });
  } catch (e) {
    logger.error(`Force sync failed: ${e.message}`);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
