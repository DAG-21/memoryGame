// Wraps async route handlers so rejected promises reach the error middleware
// instead of needing a try/catch in every controller function.
function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { asyncHandler };
