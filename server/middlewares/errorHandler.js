/**
 * middlewares/errorHandler.js
 * Global Express error-handling middleware.
 * Must be the LAST middleware registered in server.js.
 *
 * Handles:
 * - Mongoose validation errors    → 400
 * - Mongoose duplicate key errors → 409
 * - JWT errors                    → 401
 * - General errors                → 500
 */

const { sendError } = require('../utils/apiResponse');

/**
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function errorHandler(err, req, res, next) {
  console.error(`[ERROR] ${req.method} ${req.path} →`, err.message);

  // ── Mongoose Validation Error ────────────────────────────────────
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return sendError(res, {
      status: 400,
      message: `Validation failed: ${messages.join(', ')}`,
      error: err.message,
    });
  }

  // ── Mongoose Duplicate Key ───────────────────────────────────────
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return sendError(res, {
      status: 409,
      message: `Duplicate value for ${field}. Resource already exists.`,
      error: err.message,
    });
  }

  // ── Mongoose Cast Error (invalid ObjectId / format) ─────────────
  if (err.name === 'CastError') {
    return sendError(res, {
      status: 400,
      message: `Invalid value for field: ${err.path}`,
      error: err.message,
    });
  }

  // ── JWT Errors ───────────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    return sendError(res, {
      status: 401,
      message: 'Invalid token. Please log in again.',
      error: err.message,
    });
  }

  if (err.name === 'TokenExpiredError') {
    return sendError(res, {
      status: 401,
      message: 'Session expired. Please log in again.',
      error: err.message,
    });
  }

  // ── Generic / Unhandled ──────────────────────────────────────────
  return sendError(res, {
    status: err.statusCode || err.status || 500,
    message: err.message || 'Internal server error',
    error: err.stack,
  });
}

module.exports = errorHandler;
