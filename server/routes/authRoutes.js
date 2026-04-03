/**
 * routes/authRoutes.js
 * Auth endpoints — citizen OTP + vendor password login.
 */

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const { sendOtpHandler, verifyOtpHandler, vendorLoginHandler } = require('../controllers/authController');
const validate = require('../middlewares/validate');

// POST /api/auth/send-otp
router.post(
  '/send-otp',
  [
    body('aadhar')
      .trim()
      .isLength({ min: 12, max: 12 })
      .withMessage('Aadhar must be exactly 12 digits')
      .isNumeric()
      .withMessage('Aadhar must contain only digits'),
  ],
  validate,
  sendOtpHandler
);

// POST /api/auth/verify-otp
router.post(
  '/verify-otp',
  [
    body('aadhar').trim().isLength({ min: 12, max: 12 }).isNumeric(),
    body('otp').trim().isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  ],
  validate,
  verifyOtpHandler
);

// POST /api/vendor/login  — mounted under /api/vendor in server.js
// Exported separately so vendorRoutes can use it too.
router.post(
  '/vendor-login',
  [
    body('vendorId').trim().notEmpty().withMessage('Vendor ID required'),
    body('password').notEmpty().withMessage('Password required'),
  ],
  validate,
  vendorLoginHandler
);

module.exports = router;
