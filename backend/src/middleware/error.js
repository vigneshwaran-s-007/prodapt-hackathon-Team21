// src/middleware/error.js — central error handler.
// Every error becomes the frozen shape: { error: { code, message, ...extra } }.

const { ZodError } = require('zod');
const { AppError } = require('../utils/errors');
const env = require('../config/env');

// eslint-disable-next-line no-unused-vars (Express needs the 4-arg signature)
function errorHandler(err, req, res, next) {
  // Zod validation failures -> 400 with field details.
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }

  // MySQL unique-constraint hit — a seat got booked by someone else first.
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      error: { code: 'SEATS_TAKEN', message: 'One or more seats are no longer available' },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, ...err.extra },
    });
  }

  // Unknown/unexpected — log server-side, hide details from the client.
  console.error('[error]', err);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProduction ? 'Something went wrong' : String(err && err.message),
    },
  });
}

module.exports = errorHandler;
