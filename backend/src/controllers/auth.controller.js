// src/controllers/auth.controller.js

const { z } = require('zod');
const authService = require('../services/auth.service');
const env = require('../config/env');
const { badRequest, notFound } = require('../utils/errors');

// --- schemas ---------------------------------------------------------------
const refreshSchema = z.object({ refreshToken: z.string().min(1) });
const devLoginSchema = z.object({ userId: z.coerce.number().int().positive().default(1) });

// GET /api/auth/google/callback — Passport put the token bundle on req.user.
// Return JSON per the frozen contract: { jwt, refreshToken, isNewUser }.
function googleCallback(req, res) {
  const { jwt, refreshToken, isNewUser } = req.user;
  res.json({ jwt, refreshToken, isNewUser });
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
