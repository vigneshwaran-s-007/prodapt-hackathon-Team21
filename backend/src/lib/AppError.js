// Typed application error. Carries a stable machine `code`, a human `message`,
// and the HTTP status to emit. The central error middleware turns any AppError
// into the frozen error shape: { error: { code, message } }.
export class AppError extends Error {
  /**
   * @param {string} code    stable, machine-readable code, e.g. 'BAD_REQUEST'
   * @param {string} message human-readable message
   * @param {number} httpStatus HTTP status to respond with (default 400)
   */
  constructor(code, message, httpStatus = 400) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export const badRequest = (message) => new AppError('BAD_REQUEST', message, 400);
export const notFound = (message) => new AppError('NOT_FOUND', message, 404);
