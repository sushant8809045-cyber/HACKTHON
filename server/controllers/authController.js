/**
 * controllers/authController.js
 * Citizen OTP-based authentication.
 * Vendor username/password authentication.
 */

const User = require('../models/User');
const Vendor = require('../models/Vendor');
const bcrypt = require('bcryptjs');
const { signToken } = require('../middlewares/auth');
const { generateOtp, getOtpExpiry, sendOtp, validateOtp } = require('../utils/otpGenerator');
const { sendSuccess, sendError } = require('../utils/apiResponse');

// ──────────────────────────────────────────────────────────────────────────────
// CITIZEN AUTH — OTP
// ──────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/send-otp
 * Body: { aadhar, phone }
 *
 * Looks up the citizen by aadhar.
 * Generates an OTP, stores it (hashed if real), and "sends" it.
 */
async function sendOtpHandler(req, res, next) {
  try {
    const { aadhar, phone } = req.body;

    // Find citizen
    const user = await User.findOne({ aadhar }).select('+otp');
    if (!user) {
      return sendError(res, {
        status: 404,
        message: 'No citizen found with this Aadhar number.',
      });
    }

    const otp = generateOtp();
    const expiresAt = getOtpExpiry();

    // Save OTP to DB (store plain in dev, hash in production)
    user.otp = { code: otp, expiresAt };
    await user.save();

    // Send via SMS (no-op in dev)
    const phoneToUse = phone || user.phone;
    if (phoneToUse) {
      await sendOtp(phoneToUse, otp);
    }

    const response = { message: 'OTP sent successfully' };

    // In development, return the OTP in the response for convenience
    if (process.env.NODE_ENV !== 'production') {
      response.otp = otp; // REMOVE THIS IN PRODUCTION
      response.expiresAt = expiresAt;
    }

    return sendSuccess(res, { message: 'OTP sent', data: response });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/verify-otp
 * Body: { aadhar, otp }
 *
 * Verifies the OTP and returns a JWT on success.
 */
async function verifyOtpHandler(req, res, next) {
  try {
    const { aadhar, otp } = req.body;

    const user = await User.findOne({ aadhar }).select('+otp');
    if (!user) {
      return sendError(res, { status: 404, message: 'Citizen not found.' });
    }

    const { valid, reason } = validateOtp(otp, user.otp?.code, user.otp?.expiresAt);
    if (!valid) {
      return sendError(res, { status: 401, message: reason || 'OTP verification failed.' });
    }

    // Clear OTP after use
    user.otp = { code: null, expiresAt: null };
    await user.save();

    // Issue JWT
    const token = signToken({
      id: user._id.toString(),
      role: 'citizen',
      aadhar: user.aadhar,
    });

    return sendSuccess(res, {
      message: 'Login successful',
      data: {
        token,
        user: {
          aadhar: user.aadhar,
          name: user.name,
          rationCardNo: user.rationCardNo,
          category: user.category,
          familyMembers: user.familyMembers,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// VENDOR AUTH — Password
// ──────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/vendor/login
 * Body: { vendorId, password }
 */
async function vendorLoginHandler(req, res, next) {
  try {
    const { vendorId, password } = req.body;

    const vendor = await Vendor.findOne({ vendorId }).select('+password');
    if (!vendor) {
      return sendError(res, { status: 404, message: 'Vendor not found.' });
    }

    const isMatch = await bcrypt.compare(password, vendor.password);
    if (!isMatch) {
      return sendError(res, { status: 401, message: 'Invalid credentials.' });
    }

    const token = signToken({
      id: vendor._id.toString(),
      role: 'vendor',
      vendorId: vendor.vendorId,
    });

    // Strip password before response
    const vendorData = vendor.toObject();
    delete vendorData.password;

    return sendSuccess(res, {
      message: 'Vendor login successful',
      data: { token, vendor: vendorData },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { sendOtpHandler, verifyOtpHandler, vendorLoginHandler };
