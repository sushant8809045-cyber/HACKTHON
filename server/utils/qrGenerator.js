/**
 * utils/qrGenerator.js
 * Generates a JSON payload string that can be encoded as a QR code
 * by any frontend QR library (e.g. qrcode.js, react-qr-code).
 *
 * The payload is a signed JWT so the vendor app can verify
 * authenticity without a DB round-trip.
 */

const jwt = require('jsonwebtoken');

const QR_EXPIRY = '1d'; // Token QR valid for 1 day

/**
 * Generates a QR payload string for a given booking token.
 *
 * @param {{ tokenId, userAadhar, vendorId, slot, items }} tokenData
 * @returns {string}  JWT string — encode this as QR on the frontend
 */
function generateQrPayload(tokenData) {
  const payload = {
    tokenId: tokenData.tokenId,
    aadhar: tokenData.userAadhar,
    vendorId: tokenData.vendorId,
    slot: tokenData.slot,
    items: tokenData.items,
    iss: 'annadarpan',
  };

  const secret = process.env.JWT_SECRET || 'annadarpan_qr_secret';
  return jwt.sign(payload, secret, { expiresIn: QR_EXPIRY });
}

/**
 * Verifies and decodes a QR payload.
 *
 * @param {string} qrString
 * @returns {{ valid: boolean, data?: object, error?: string }}
 */
function verifyQrPayload(qrString) {
  try {
    const secret = process.env.JWT_SECRET || 'annadarpan_qr_secret';
    const data = jwt.verify(qrString, secret);
    return { valid: true, data };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

module.exports = { generateQrPayload, verifyQrPayload };
