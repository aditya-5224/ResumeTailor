const { getRedisClient } = require('../../infra/providers/redis.provider');

class InMemoryCache {
  constructor() {
    this.store = new Map();
  }

  get(key) {
    const value = this.store.get(key);
    if (!value) return null;
    if (Date.now() > value.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return value.data;
  }

  set(key, data, ttlMs) {
    this.store.set(key, {
      data,
      expiresAt: Date.now() + ttlMs,
    });
  }
}

const inMemoryCache = new InMemoryCache();

async function get(key) {
  const redisClient = await getRedisClient();
  if (redisClient) {
    const value = await redisClient.get(key);
    return value ? JSON.parse(value) : null;
  }

  return inMemoryCache.get(key);
}

async function set(key, data, ttlMs) {
  const redisClient = await getRedisClient();
  if (redisClient) {
    const ttlSeconds = Math.max(1, Math.floor(ttlMs / 1000));
    await redisClient.set(key, JSON.stringify(data), 'EX', ttlSeconds);
    return;
  }

  inMemoryCache.set(key, data, ttlMs);
}

module.exports = {
  get,
  set,
};
