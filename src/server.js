require('dotenv').config();
const app = require('./app');
const sequelize = require('./config/database');
const { getRedisClient } = require('./config/redis');
const upstoxScheduler = require('./upstox/upstoxScheduler');
const ipoScraper = require('./ipo/services/ipoScraperService');
const cron = require('node-cron');
const logger = require('./config/logger');

const PORT = parseInt(process.env.PORT || '8080');

async function bootstrap() {
  try {
    // Connect to MySQL
    await sequelize.authenticate();
    logger.info('MySQL connected successfully.');

    // Sync models — only create missing tables, don't alter existing ones
    await sequelize.sync({ alter: false });
    logger.info('Database models synced.');

    // Attempt Redis ping (optional — app works without Redis)
    try {
      const redis = getRedisClient();
      await redis.ping();
      logger.info('Redis connected successfully.');
    } catch (e) {
      logger.warn('Redis unavailable on startup. LTP cache will use in-memory fallback.');
    }

    // Start HTTP server
    app.listen(PORT, () => {
      logger.info(`pape-trade-express running on port ${PORT}`);
    });

    // Run startup data sync (instruments + market quotes) — mirrors @PostConstruct
    await upstoxScheduler.onStartUp();

    // Schedule IPO Data Scraper (Daily at 2:00 AM)
    cron.schedule('0 2 * * *', () => {
      logger.info('Running Scheduled IPO Scrape...');
      ipoScraper.runScrape().catch(err => logger.error(`Scheduled Scrape failed: ${err.message}`));
    }, {
      timezone: 'Asia/Kolkata'
    });

  } catch (e) {
    logger.error(`Failed to start server: ${e.message}`, e);
    process.exit(1);
  }
}

bootstrap();

// Prevent unhandled promise rejections from crashing the server
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
});
