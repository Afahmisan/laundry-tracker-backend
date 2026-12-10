// Validasi input di batas API memakai skema zod.
// Body yang lolos menggantikan req.body. Query yang lolos disimpan di req.validQuery
// (di Express 5, req.query hanya bisa dibaca).
// ZodError dilempar ke error-handler → 400 VALIDATION_ERROR + fields.
export function validate({ body, query, params } = {}) {
  return (req, res, next) => {
    if (body) req.body = body.parse(req.body ?? {});
    if (query) req.validQuery = query.parse(req.query);
    if (params) req.validParams = params.parse(req.params);
    next();
  };
}
