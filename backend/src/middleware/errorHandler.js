const { ApiError } = require('./ApiError');

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err.name === 'ValidationError') {
    // Mongoose schema validation failure
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages.join('; ') });
  }

  if (err.code === 11000) {
    // MongoDB duplicate key error (unique index violation)
    const field = Object.keys(err.keyPattern || {}).join(', ');
    return res.status(409).json({ error: `Duplicate value for unique field(s): ${field}` });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid id format for field '${err.path}'` });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = { errorHandler };
