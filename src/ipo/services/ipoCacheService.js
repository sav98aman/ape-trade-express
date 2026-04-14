const logger = require('../../config/logger');

class IpoCacheService {
  constructor() {
    this.cache = new Map();
    this.lastRefreshedDate = this.getTodayIST();
  }

  /**
   * Get the current date in YYYY-MM-DD format (IST)
   */
  getTodayIST() {
    const now = new Date();
    // Simplified IST conversion: UTC + 5:30
    const ist = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
    return ist.toISOString().split('T')[0];
  }

  /**
   * Check if the cache needs to be invalidated due to date change
   */
  checkDateInvalidation() {
    const today = this.getTodayIST();
    if (this.lastRefreshedDate !== today) {
      logger.info(`Date changed from ${this.lastRefreshedDate} to ${today}. Invalidating IPO cache.`);
      this.clear();
      this.lastRefreshedDate = today;
      return true;
    }
    return false;
  }

  /**
   * Get cached data for a specific status and type
   */
  get(status, type) {
    this.checkDateInvalidation();
    const key = `${status || 'ALL'}:${type || 'ALL'}`;
    const entry = this.cache.get(key);
    if (entry) {
      logger.info(`Cache hit for IPO list: ${key}`);
      return entry;
    }
    return null;
  }

  /**
   * Set cache data for a specific status and type
   */
  set(status, type, data) {
    const key = `${status || 'ALL'}:${type || 'ALL'}`;
    this.cache.set(key, data);
    logger.info(`Cached ${data.length} IPOs for: ${key}`);
  }

  /**
   * Entirely clear the cache
   */
  clear() {
    this.cache.clear();
    logger.info('IPO cache cleared.');
  }
}

// Singleton instance
module.exports = new IpoCacheService();
