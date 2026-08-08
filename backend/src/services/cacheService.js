const redis = require('../../db/redis');

class RedisCacheService {
  async get(key) { return redis.get(key); }
  async set(key, val, ttl) { return ttl ? redis.set(key, val, 'EX', ttl) : redis.set(key, val); }
  async del(key) { return redis.del(key); }
}

class MockCacheService {
  constructor() { this.store = new Map(); }
  async get(key) { return this.store.get(key) || null; }
  async set(key, val, ttl) {
    this.store.set(key, val);
    if (ttl) setTimeout(() => this.store.delete(key), ttl * 1000);
    return 'OK';
  }
  async del(key) { const had = this.store.has(key); this.store.delete(key); return had ? 1 : 0; }
}

const useMock = (process.env.CACHE_PROVIDER || 'real').toLowerCase() === 'mock';
module.exports = useMock ? new MockCacheService() : new RedisCacheService();
