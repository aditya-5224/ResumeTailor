const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('../../config/env');

const routes = require('../../routes');
const requestLogger = require('../../middlewares/request-logger');
const apiRateLimiter = require('../../middlewares/rate-limit');
const requestTimeout = require('../../middlewares/timeout');
const errorHandler = require('../../shared/errors/error-handler');

const app = express();

app.use(helmet());
app.use(cors(env.CORS_ORIGIN ? { origin: env.CORS_ORIGIN.split(','), exposedHeaders: ['X-Resume-Pages', 'Content-Disposition'] } : { exposedHeaders: ['X-Resume-Pages', 'Content-Disposition'] }));
app.use(express.json({ limit: '10mb' }));
app.use(requestTimeout);
app.use(requestLogger);
app.use(apiRateLimiter);

app.use(routes);

app.use(errorHandler);

module.exports = app;
