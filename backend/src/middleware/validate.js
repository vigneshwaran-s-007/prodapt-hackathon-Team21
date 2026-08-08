// src/middleware/validate.js — Zod validation middleware.
//
// Usage: router.post('/', validate({ body: schema }), controller)
// Validated + coerced data replaces req.body/req.query/req.params. A ZodError
// is thrown on failure and handled centrally as a 400 VALIDATION_ERROR.

module.exports = function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.query) req.query = schemas.query.parse(req.query);
      if (schemas.params) req.params = schemas.params.parse(req.params);
      next();
    } catch (err) {
      next(err); // ZodError -> central handler
    }
  };
};
