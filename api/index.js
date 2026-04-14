const app = require('../src/app');
const sequelize = require('../src/config/database');
const logger = require('../src/config/logger');

// Cache for indicating if DB is initialized in this execution environment
let isDbInitialized = false;

module.exports = async (req, res) => {
  try {
    if (!isDbInitialized) {
      logger.info('Initializing Database connection for serverless function...');
      await sequelize.authenticate();
      // Syncing is usually done in a separate CI/CD step or admin route,
      // but we do it here safely (alter: false) if needed for quick tests.
      await sequelize.sync({ alter: false });
      isDbInitialized = true;
      logger.info('Database initialized successfully.');
    }
  } catch (e) {
    logger.error('Database connection failed in serverless entry point:', e);
  }

  // Delegate the actual request processing to the Express app
  return app(req, res);
};
