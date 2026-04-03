/**
 * utils/apiResponse.js
 * Standardized API response helpers to ensure consistent
 * JSON shape across all endpoints.
 *
 * Shape:
 * {
 *   success: boolean,
 *   message: string,
 *   data:    any | null,
 *   error:   string | null  (only in error responses)
 * }
 */

/**
 * Sends a success response.
 * @param {import('express').Response} res
 * @param {object} opts
 * @param {number}  [opts.status=200]    - HTTP status code
 * @param {string}  [opts.message='OK']  - Human-readable message
 * @param {*}       [opts.data=null]     - Response payload
 */
function sendSuccess(res, { status = 200, message = 'OK', data = null } = {}) {
  return res.status(status).json({
    success: true,
    message,
    data,
  });
}

/**
 * Sends an error response.
 * @param {import('express').Response} res
 * @param {object} opts
 * @param {number}  [opts.status=500]               - HTTP status code
 * @param {string}  [opts.message='Server error']   - Human-readable message
 * @param {string}  [opts.error=null]               - Technical error detail
 */
function sendError(res, { status = 500, message = 'Server error', error = null } = {}) {
  return res.status(status).json({
    success: false,
    message,
    error: process.env.NODE_ENV === 'production' ? null : error,
  });
}

module.exports = { sendSuccess, sendError };
