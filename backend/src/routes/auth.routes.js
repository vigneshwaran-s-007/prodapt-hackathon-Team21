// src/routes/auth.routes.js — /api/auth/*

const express = require('express');
const passport = require('../config/passport');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const ctrl = require('../controllers/auth.controller');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

const router = express.Router();

// --- Google OAuth ----------------------------------------------------------
// Only mounted when credentials exist; otherwise return a helpful 503 so the
// team knows to use dev-login instead of hitting a broken redirect.
if (env.googleConfigured) {
  router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));
  router.get(
    '/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: '/api/auth/google/failure' }),
    ctrl.googleCallback
  );
} else {
  const notConfigured = (_req, _res, next) =>
    next(new AppError(503, 'OAUTH_NOT_CONFIGURED', 'Google OAuth is not configured; use POST /api/auth/dev-login'));
  router.get('/google', notConfigured);
  router.get('/google/callback', notConfigured);
}

// --- Token refresh ---------------------------------------------------------
router.post('/refresh', validate({ body: ctrl.refreshSchema }), asyncHandler(ctrl.refresh));

// --- Dev login (non-production only) ---------------------------------------
router.post('/dev-login', validate({ body: ctrl.devLoginSchema }), asyncHandler(ctrl.devLogin));

module.exports = router;
