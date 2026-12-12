// Express 4 does not catch rejected promises from async handlers; a single failed DB call would
// crash the whole process. This wraps every route handler so errors reach the error middleware.
export function asyncSafe(router) {
  const wrap = (fn) =>
    fn.length >= 4
      ? fn
      : (req, res, next) => {
          try {
            const out = fn(req, res, next);
            if (out && typeof out.catch === 'function') out.catch(next);
          } catch (e) {
            next(e);
          }
        };
  for (const layer of router.stack)
    if (layer.route) for (const l of layer.route.stack) l.handle = wrap(l.handle);
  return router;
}
