// src/middleware/asyncHandler.js — wrap async route handlers so thrown/rejected
// errors reach the central error middleware instead of crashing the process.

module.exports = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
