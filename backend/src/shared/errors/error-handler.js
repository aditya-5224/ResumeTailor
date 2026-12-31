const AppError = require('./app-error');
const logger = require('../logger/logger');

function errorHandler(err, req, res, next) {
  const clientStatus = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : null; // e.g. malformed JSON, payload too large
  const statusCode = err instanceof AppError ? err.statusCode : clientStatus || 500;

  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    requestId: req.requestId,
  });

  const payload = {
    success: false,
    data: null,
    error: {
      message: err.message || 'Internal server error',
      details: err.details || null,
    },
  };

  // Preserve legacy response shape for existing resume endpoints.
  if (req.path === '/api/tailor-resume') {
    return res.status(statusCode).json({ error: err.message, details: err.details || undefined });
  }

  return res.status(statusCode).json(payload);
}

module.exports = errorHandler;
