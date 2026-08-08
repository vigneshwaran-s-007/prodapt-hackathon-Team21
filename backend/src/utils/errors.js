// src/utils/errors.js — typed application errors.
//
// Throw an AppError from any layer; the central error middleware turns it into
// the frozen error shape { error: { code, message } } with the right status.

class AppError extends Error {
  /**
   * @param {number} status  HTTP status code
   * @param {string} code    stable machine code, e.g. 'SEATS_TAKEN'
   * @param {string} message human-readable message
   * @param {object} [extra] optional extra fields merged into the error body
   */
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

// Convenience constructors for the codes we use.
const badRequest = (msg, extra) => new AppError(400, 'BAD_REQUEST', msg, extra);
const unauthorized = (msg = 'Authentication required') =>
  new AppError(401, 'UNAUTHORIZED', msg);
const forbidden = (msg = 'Forbidden') => new AppError(403, 'FORBIDDEN', msg);
const notFound = (msg = 'Not found') => new AppError(404, 'NOT_FOUND', msg);
const conflict = (code, msg, extra) => new AppError(409, code, msg, extra);

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
