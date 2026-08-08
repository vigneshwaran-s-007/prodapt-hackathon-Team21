// src/middleware/auth.js — require a valid access JWT.
//
// Reads `Authorization: Bearer <jwt>`, verifies it, and sets
// req.user = { id, email, name }. Responds 401 on missing/invalid/expired token.

const authService = require('../services/auth.service');
const { unauthorized } = require('../utils/errors');

function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized('Missing Bearer token'));
  try {
    const payload = authService.verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    next();
  } catch (_) {
    next(unauthorized('Invalid or expired token'));
  }
}

// Named aliases used by AI routes (optionalAuthenticateJWT lets guests use the assistant).
function authenticateJWT(req, res, next) { return requireAuth(req, res, next); }

function optionalAuthenticateJWT(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' && !token) return next();
  try {
    const payload = authService.verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
  } catch (_) {}
  next();
}

module.exports = requireAuth;
module.exports.authenticateJWT = authenticateJWT;
module.exports.optionalAuthenticateJWT = optionalAuthenticateJWT;
