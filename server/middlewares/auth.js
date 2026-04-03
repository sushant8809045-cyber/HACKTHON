/**
 * middlewares/auth.js
 * JWT-based authentication middleware.
 *
 * How to use:
 *   router.get('/protected', authenticate, controller);
 *   router.get('/vendor-only', authenticate, authorize('vendor'), controller);
 *
 * The JWT payload must contain { id, role } where role is:
 *   "citizen" | "vendor" | "government" | "admin"
 */

const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/apiResponse');

/**
 * Verifies the Bearer JWT in the Authorization header.
 * Attaches { id, role, aadhar? } to req.user on success.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, {
      status: 401,
      message: 'Access denied. No token provided.',
    });
  }

  const token = authHeader.slice(7); // Remove "Bearer "

  try {
    const secret = process.env.JWT_SECRET || 'annadarpan_super_secret_key';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    // Further handled by errorHandler
    next(err);
  }
}

/**
 * Role-based authorization guard (use after authenticate).
 * @param {...string} roles - Allowed roles
 * @returns {import('express').RequestHandler}
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return sendError(res, {
        status: 403,
        message: `Access denied. Required role(s): ${roles.join(', ')}`,
      });
    }
    next();
  };
}

/**
 * Issues a signed JWT for an authenticated entity.
 * @param {{ id: string, role: string, [extra: string]: any }} payload
 * @returns {string}
 */
function signToken(payload) {
  const secret = process.env.JWT_SECRET || 'annadarpan_super_secret_key';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(payload, secret, { expiresIn });
}

module.exports = { authenticate, authorize, signToken };
