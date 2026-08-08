// src/config/env.js — single source of runtime config.
// Loads the repo-root .env (shared with docker-compose) exactly once, then
// exposes a typed, defaulted config object. Nothing else in the app reads
// process.env directly.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-jwt-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
    accessTtl: '15m',
    refreshTtl: '7d',
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL ||
      'http://localhost:4000/api/auth/google/callback',
  },

  // Seat hold time-to-live in seconds (Redis EX). Matches the 5-min contract.
  holdTtlSeconds: 300,
};

env.isProduction = env.nodeEnv === 'production';
// Google OAuth is only wired up if real credentials are present.
env.googleConfigured = Boolean(env.google.clientId && env.google.clientSecret);

module.exports = env;
