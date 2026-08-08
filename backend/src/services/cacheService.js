// server/src/services/cacheService.js — CacheService adapter implementation
const redis = require('../../db/redis');

/**
 * Real Redis implementation of CacheService
 */
class RedisCacheService {
  async get(key) {
    return redis.get(key);
  }

  async set(key, val, ttl) {
    if (ttl) {
      return redis.set(key, val, 'EX', ttl);
    }
    return redis.set(key, val);
  }

  async del(key) {
    return redis.del(key);
  }
}

/**
 * In-memory Mock implementation of CacheService for local development/testing without Redis
 */
class MockCacheService {
  constructor() {
    this.store = new Map();
  }

  async get(key) {
    return this.store.get(key) || null;
  }

  async set(key, val, ttl) {
    this.store.set(key, val);
    if (ttl) {
      setTimeout(() => this.store.delete(key), ttl * 1000);
    }
    return 'OK';
  }

  async del(key) {
    const existed = this.store.has(key);
    this.store.delete(key);
    return existed ? 1 : 0;
  }
}

// Toggle cache provider based on env var (default to real Redis client)
const useMock = (process.env.CACHE_PROVIDER || 'real').toLowerCase() === 'mock';
const cacheService = useMock ? new MockCacheService() : new RedisCacheService();

module.exports = cacheService;
