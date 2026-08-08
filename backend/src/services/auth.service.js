// src/services/auth.service.js — JWT issuance/verification + find-or-create.
//
// Stateless auth: the refresh token is itself a signed 7-day JWT (type:'refresh')
// — nothing is stored server-side. Access tokens live 15 minutes.

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepo = require('../repositories/user.repo');
const { unauthorized } = require('../utils/errors');

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name, type: 'access' },
    env.jwt.secret,
    { expiresIn: env.jwt.accessTtl }
  );
}

function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, type: 'refresh' }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshTtl,
  });
}

/** Verify an access token. Throws on invalid/expired. */
function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.jwt.secret);
  if (payload.type !== 'access') throw new Error('Wrong token type');
  return payload;
}

/** Issue a fresh access token from a valid refresh token. */
async function refreshAccessToken(refreshToken) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch (_e) {
    throw unauthorized('Invalid or expired refresh token');
  }
  if (payload.type !== 'refresh') throw unauthorized('Wrong token type');
  const user = await userRepo.findById(payload.sub);
  if (!user) throw unauthorized('User no longer exists');
  return { jwt: signAccessToken(user) };
}

/**
 * Google profile -> our user. Returns { jwt, refreshToken, isNewUser }.
 * Called by the OAuth callback and (with a synthetic profile) dev-login.
 */
async function loginWithGoogleProfile({ google_id, email, name }) {
  const { user, isNew } = await userRepo.findOrCreateByGoogle({ google_id, email, name });
  return {
    jwt: signAccessToken(user),
    refreshToken: signRefreshToken(user),
    isNewUser: isNew,
    user,
  };
}

/** Dev-only: issue tokens for an existing seed user without Google. */
async function devLogin(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw unauthorized(`No user with id ${userId}`);
  return {
    jwt: signAccessToken(user),
    refreshToken: signRefreshToken(user),
    isNewUser: false,
  };
}

module.exports = {
  signAccessToken, signRefreshToken, verifyAccessToken,
  refreshAccessToken, loginWithGoogleProfile, devLogin,
};
