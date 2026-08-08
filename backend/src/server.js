// src/server.js — process entrypoint. Starts the HTTP listener.

const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`[server] listening on http://localhost:${env.port} (${env.nodeEnv})`);
  if (!env.googleConfigured) {
    console.log('[server] Google OAuth not configured — use POST /api/auth/dev-login for tokens');
  }
});
