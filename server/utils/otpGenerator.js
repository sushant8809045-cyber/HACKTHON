/**
 * utils/otpGenerator.js
 * OTP generation and verification helpers.
 *
 * In development (USE_REAL_OTP=false) the OTP is always "123456"
 * and is returned in the API response for testing convenience.
 *
 * In production replace sendOtp() with a real SMS gateway call
 * (e.g. Twilio, MSG91, Fast2SMS).
 */

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10);

/**
 * Generates a random numeric OTP string of `OTP_LENGTH` digits.
 * @returns {string}
 */
function generateOtp() {
  if (process.env.USE_REAL_OTP !== 'true') {
    return '123456'; // Fixed dev OTP — never use in production
  }
  // Cryptographically secure random number
  const crypto = require('crypto');
  const max = Math.pow(10, OTP_LENGTH);
  const otp = crypto.randomInt(0, max).toString().padStart(OTP_LENGTH, '0');
  return otp;
}

/**
 * Returns the expiry Date object for a freshly generated OTP.
 * @returns {Date}
 */
function getOtpExpiry() {
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + OTP_EXPIRY_MINUTES);
  return expiry;
}

/**
 * Sends the OTP to the user.
 * In development mode this is a no-op; in production integrate SMS.
 *
 * @param {string} phone - 10-digit phone number
 * @param {string} otp   - OTP to send
 * @returns {Promise<void>}
 */
async function sendOtp(phone, otp) {
  if (process.env.USE_REAL_OTP !== 'true') {
    console.log(`[DEV] OTP for ${phone}: ${otp}`);
    return;
  }

  // ── Production: plug in your SMS gateway here ──────────────────
  // const client = require('twilio')(TWILIO_SID, TWILIO_TOKEN);
  // await client.messages.create({
  //   body: `Your Annadarpan OTP is ${otp}. Valid for ${OTP_EXPIRY_MINUTES} minutes.`,
  //   from: '+1XXXXXXXXXX',
  //   to: `+91${phone}`,
  // });
  throw new Error('SMS gateway not configured. Set USE_REAL_OTP=false for development.');
}

/**
 * Validates an OTP string against the stored hash and expiry.
 *
 * @param {string} inputOtp  - OTP entered by user
 * @param {string} storedOtp - OTP stored in DB
 * @param {Date}   expiresAt - Expiry timestamp from DB
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateOtp(inputOtp, storedOtp, expiresAt) {
  if (!storedOtp || !expiresAt) {
    return { valid: false, reason: 'No OTP requested' };
  }
  if (new Date() > new Date(expiresAt)) {
    return { valid: false, reason: 'OTP has expired' };
  }
  if (inputOtp !== storedOtp) {
    return { valid: false, reason: 'Invalid OTP' };
  }
  return { valid: true };
}

module.exports = { generateOtp, getOtpExpiry, sendOtp, validateOtp };
