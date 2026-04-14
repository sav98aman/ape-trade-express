const UserActivityLog = require('./UserActivityLog');
const logger = require('../config/logger');

// Fire-and-forget — mirrors Spring @Async behavior
async function track(user, eventType, metadata = null) {
  try {
    await UserActivityLog.create({ userId: user.id, eventType, metadata });
  } catch (e) {
    logger.error(`Failed to save activity log: ${e.message}`);
  }
}

module.exports = { track };
