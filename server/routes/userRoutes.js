/**
 * routes/userRoutes.js
 * Citizen-facing REST endpoints.
 */

const express = require('express');
const { body, param, query } = require('express-validator');
const router = express.Router();

const {
  registerUser,
  getUserDashboard,
  getAllVendors,
  getRecommendedVendorsHandler,
  bookToken,
  getUserTokens,
  submitFeedback,
} = require('../controllers/userController');

const validate = require('../middlewares/validate');
// Optionally protect with: const { authenticate } = require('../middlewares/auth');

// ── User Registration ────────────────────────────────────────────────────────
// POST /api/user/register
router.post(
  '/user/register',
  [
    body('aadhar').trim().isLength({ min: 12, max: 12 }).isNumeric().withMessage('Valid Aadhar required'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('rationCardNo').trim().notEmpty().withMessage('Ration Card Number is required'),
    body('email').optional().isEmail().withMessage('Valid email is required'),
    body('phone').optional().isNumeric().isLength({ min: 10, max: 10 }).withMessage('Valid phone required'),
  ],
  validate,
  registerUser
);

// ── User Dashboard ────────────────────────────────────────────────────────────
// GET /api/user/:aadhar
router.get(
  '/user/:aadhar',
  [param('aadhar').isLength({ min: 12, max: 12 }).isNumeric()],
  validate,
  getUserDashboard
);

// ── Vendor Listing ────────────────────────────────────────────────────────────
// GET /api/vendors
router.get('/vendors', getAllVendors);

// GET /api/vendors/recommended
router.get('/vendors/recommended', getRecommendedVendorsHandler);

// ── Token Booking ─────────────────────────────────────────────────────────────
// POST /api/token/book
router.post(
  '/token/book',
  [
    body('aadhar').trim().isLength({ min: 12, max: 12 }).isNumeric().withMessage('Valid Aadhar required'),
    body('vendorId').trim().notEmpty().withMessage('Vendor ID required'),
    body('slot').trim().notEmpty().withMessage('Slot required'),
    body('items').optional().isObject().withMessage('Items must be an object'),
    body('paymentMode')
      .optional()
      .isIn(['cash', 'upi', 'card', 'subsidized'])
      .withMessage('Invalid payment mode'),
  ],
  validate,
  bookToken
);

// GET /api/token/user/:aadhar
router.get(
  '/token/user/:aadhar',
  [param('aadhar').isLength({ min: 12, max: 12 }).isNumeric()],
  validate,
  getUserTokens
);

// ── Citizen Feedback ──────────────────────────────────────────────────────────
// POST /api/feedback
router.post(
  '/feedback',
  [
    body('userId').trim().notEmpty().withMessage('User ID required'),
    body('vendorId').trim().notEmpty().withMessage('Vendor ID required'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1–5'),
    body('comment').optional().isString().trim().isLength({ max: 500 }),
    body('quality').optional().isIn(['good', 'average', 'poor']),
    body('service').optional().isIn(['good', 'average', 'poor']),
  ],
  validate,
  submitFeedback
);

module.exports = router;
