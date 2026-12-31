const rateLimit = require('express-rate-limit');

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  // live preview / ATS score have their own limiter in resume.routes.js
  skip: (req) => req.path === '/api/resume/preview' || req.path === '/api/resume/ats-score',
  message: {
    success: false,
    data: null,
    error: { message: 'Too many requests. Please try again later.' },
  },
});

module.exports = apiRateLimiter;
