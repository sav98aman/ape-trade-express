const express = require('express');
const router = express.Router();
const upstoxHistoryService = require('../../upstox/history/upstoxHistoryService');
const logger = require('../../config/logger');

// GET /paper/history/:instrumentKey?interval=1D&from=YYYY-MM-DD&to=YYYY-MM-DD
router.get('/:instrumentKey', async (req, res) => {
  const { instrumentKey } = req.params;
  const { interval = '1D', to, from } = req.query;

  logger.info(`Fetching history for instrument: ${instrumentKey} with interval: ${interval}`);

  let unit = 'day';
  let intervalVal = 1;

  if (interval.endsWith('m')) {
    unit = 'minute';
    intervalVal = parseInt(interval.replace('m', ''));
  } else if (interval.toUpperCase().endsWith('H')) {
    unit = 'minute';
    intervalVal = parseInt(interval.replace(/[Hh]/, '')) * 60;
  } else if (interval.toUpperCase().endsWith('D')) {
    unit = 'day';
    intervalVal = 1;
  }

  const fmt = (d) => d.toISOString().split('T')[0];
  const endDate = to ? to : fmt(new Date());
  let startDate;
  if (from) {
    startDate = from;
  } else {
    const d = new Date(endDate);
    d.setDate(d.getDate() - (unit === 'day' ? 90 : 5));
    startDate = fmt(d);
  }

  try {
    const candles = await upstoxHistoryService.getCandles(instrumentKey, unit, intervalVal, startDate, endDate);
    res.json({ data: { candles } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
