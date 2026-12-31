const env = require('../config/env');

function requestTimeout(req, res, next) {
  res.setTimeout(env.REQUEST_TIMEOUT_MS, () => {
    if (!res.headersSent) {
      res.status(504).json({
        success: false,
        data: null,
        error: { message: 'Request timeout' },
      });
    }
  });

  next();
}

module.exports = requestTimeout;
