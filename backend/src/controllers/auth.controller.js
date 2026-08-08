// src/controllers/auth.controller.js

const { z } = require('zod');
const authService = require('../services/auth.service');
const env = require('../config/env');
const { badRequest, notFound } = require('../utils/errors');

// --- schemas ---------------------------------------------------------------
const refreshSchema = z.object({ refreshToken: z.string().min(1) });
const devLoginSchema = z.object({ userId: z.coerce.number().int().positive().default(1) });

// GET /api/auth/google/callback — Passport put the token bundle on req.user.
// Serve a tiny HTML page that posts the token bundle to the opener window and
// closes itself. Using postMessage avoids the Cross-Origin-Opener-Policy trap
// where the parent can no longer read popup.closed / popup.document.
function googleCallback(req, res) {
  const payload = JSON.stringify({
    source: 'google-oauth',
    ...req.user, // { jwt, refreshToken, isNewUser }
  });
  const targetOrigin = JSON.stringify(env.frontendUrl);
  res
    .set('Content-Type', 'text/html')
    .send(`<!doctype html><html><body>
<script>
  (function () {
    var payload = ${payload};
    if (window.opener) {
      window.opener.postMessage(payload, ${targetOrigin});
    }
    window.close();
  })();
</script>
Login complete. You can close this window.
</body></html>`);
}

// POST /api/auth/refresh { refreshToken } -> { jwt }
async function refresh(req, res) {
  const { refreshToken } = req.body;
  const result = await authService.refreshAccessToken(refreshToken);
  res.json(result);
}

// POST /api/auth/dev-login { userId } -> { jwt, refreshToken, isNewUser }
// Guarded to non-production so it can never ship as an auth bypass.
async function devLogin(req, res) {
  if (env.isProduction) throw notFound('Not found');
  const { userId } = req.body;
  const result = await authService.devLogin(userId);
  res.json(result);
}

module.exports = { googleCallback, refresh, devLogin, refreshSchema, devLoginSchema, badRequest };
