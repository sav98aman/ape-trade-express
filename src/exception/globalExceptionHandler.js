const logger = require('../config/logger');

// Global error handler middleware — mirrors GlobalExceptionHandler.java
function globalExceptionHandler(err, req, res, next) {
  logger.error(`Unhandled error on ${req.method} ${req.path}: ${err.message}`, err);

  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    return res.status(400).json({
      error: 'Validation Error',
      message: err.errors ? err.errors.map((e) => e.message).join(', ') : err.message,
    });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }

  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message,
  });
}

module.exports = globalExceptionHandler;
