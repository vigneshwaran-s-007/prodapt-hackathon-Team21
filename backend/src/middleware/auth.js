// server/src/middleware/auth.js — JWT Authentication Middleware
const jwt = require('jsonwebtoken');

/**
 * Middleware to authenticate requests using JWT.
 * Expects header: Authorization: Bearer <jwt>
 */
function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authorization header is missing'
      }
    });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Bearer token is missing'
      }
    });
  }

  try {
    const secret = process.env.JWT_SECRET || 'change-me-to-a-long-random-string';
    const decoded = jwt.verify(token, secret);
    
    // Attach decoded user information to req.user
    // Payload shape should contain at least: { id, email }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Invalid or expired token'
      }
    });
  }
}

/**
 * Optional authentication middleware. 
 * If a token is provided and valid, attaches user details, but does not fail if no token is present.
 */
function optionalAuthenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return next();
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return next();
  }

  try {
    const secret = process.env.JWT_SECRET || 'change-me-to-a-long-random-string';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
  } catch (err) {
    // Silently ignore invalid tokens for optional auth
  }
  next();
}

module.exports = {
  authenticateJWT,
  optionalAuthenticateJWT
};
