// Query yang lolos disimpan di req.validQuery karena req.query di Express 5 hanya bisa dibaca.
export function validate({ body, query, params } = {}) {
  return (req, res, next) => {
    if (body) req.body = body.parse(req.body ?? {});
    if (query) req.validQuery = query.parse(req.query);
    if (params) req.validParams = params.parse(req.params);
    next();
  };
}
