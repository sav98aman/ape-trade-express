const express = require('express');
const router = express.Router();
const ipoScraper = require('../ipo/services/ipoScraperService');
const logger = require('../config/logger');

// GET /api/cron/ipo-scrape
// This endpoint is called by Vercel Cron Job
router.get('/ipo-scrape', async (req, res) => {
  // Simple check to ensure this is a legitimate call (optional but recommended)
  // Vercel sends a CRON_SECRET header if configured
  const authHeader = req.headers.authorization;
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized CRON trigger' });
  }

  logger.info('Vercel Cron: Starting IPO Scrape...');
  try {
    await ipoScraper.runScrape();
    logger.info('Vercel Cron: IPO Scrape successful');
    res.json({ status: 'completed' });
  } catch (err) {
    logger.error('Vercel Cron: IPO Scrape failed:', err);
    res.status(500).json({ status: 'failed', error: err.message });
  }
});

module.exports = router;
