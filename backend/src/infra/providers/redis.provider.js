const Redis = require('ioredis');
const env = require('../../config/env');
const logger = require('../../shared/logger/logger');

let client = null;
let initialized = false;

async function getRedisClient() {
  if (initialized) {
    return client;
  }

  initialized = true;

  if (!env.REDIS_URL) {
    logger.info('Redis cache disabled: REDIS_URL not configured. Falling back to in-memory cache.');
    client = null;
    return client;
  }

  try {
    client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
    });

    client.on('error', (error) => {
      logger.warn('Redis client error', { message: error.message });
    });

    await client.connect();
    logger.info('Redis client connected');
    return client;
  } catch (error) {
    logger.warn('Failed to connect Redis. Using in-memory cache instead.', {
      message: error.message,
    });
    client = null;
    return client;
  }
}

module.exports = {
  getRedisClient,
};
