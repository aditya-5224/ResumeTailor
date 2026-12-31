const crypto = require('crypto');
const logger = require('../shared/logger/logger');

function requestLogger(req, res, next) {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;

  const startedAt = Date.now();

  res.on('finish', () => {
    logger.info('HTTP request completed', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
    });
  });

  next();
}

module.exports = requestLogger;
