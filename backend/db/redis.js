// db/redis.js — ioredis client (seat holds, cache, rate limiting).
//
// Redis holds ONLY ephemeral state: seat holds (SET NX EX), cache entries, and
// rate-limit counters. It is never the source of truth for money or seats —
// that always lives in MySQL.
//
// Exports a single shared client. All config comes from environment variables.
// Load the repo-root .env so settings are correct regardless of import order.
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const Redis = require('ioredis');

const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: Number(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  // Fail fast on a bad command rather than buffering forever.
  maxRetriesPerRequest: 3,
  lazyConnect: false,
});

redis.on('error', (err) => {
  // Log but don't crash the process on a transient blip; commands will retry.
  console.error('[redis] connection error:', err.message);
});

redis.on('connect', () => {
  console.log('[redis] connected');
});

module.exports = redis;
