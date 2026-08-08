// src/middleware/auth.js — require a valid access JWT.
//
// Reads `Authorization: Bearer <jwt>`, verifies it, and sets
// req.user = { id, email, name }. Responds 401 on missing/invalid/expired token.

const authService = require('../services/auth.service');
const { unauthorized } = require('../utils/errors');

module.exports = function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('Missing Bearer token'));
  }
  try {
    const payload = authService.verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    next();
  } catch (_err) {
    next(unauthorized('Invalid or expired token'));
  }
};
