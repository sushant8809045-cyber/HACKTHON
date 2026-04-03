/**
 * middlewares/validate.js
 * express-validator integration helper.
 *
 * Usage:
 *   router.post('/route', [...validationRules], validate, controller);
 *
 * If any validation rule fails, a 422 response is returned immediately.
 */

const { validationResult } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

/**
 * Middleware that reads express-validator results and short-circuits
 * the request with a 422 error if validation failed.
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => `${e.path}: ${e.msg}`).join('; ');
    return sendError(res, {
      status: 422,
      message: `Validation error: ${messages}`,
      error: JSON.stringify(errors.array()),
    });
  }
  next();
}

module.exports = validate;
