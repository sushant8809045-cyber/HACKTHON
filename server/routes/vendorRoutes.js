/**
 * routes/vendorRoutes.js
 * Vendor-facing REST endpoints.
 */

const express = require('express');
const { body, param } = require('express-validator');
const router = express.Router();

const {
  getVendorDashboard,
  getVendorTokenQueue,
  updateTokenStatus,
  updateStock,
  submitVendorFeedback,
} = require('../controllers/vendorController');

const { vendorLoginHandler } = require('../controllers/authController');
const validate = require('../middlewares/validate');

// POST /api/vendor/login
router.post(
  '/login',
  [
    body('vendorId').trim().notEmpty().withMessage('Vendor ID required'),
    body('password').notEmpty().withMessage('Password required'),
  ],
  validate,
  vendorLoginHandler
);

// GET /api/vendor/:vendorId — dashboard
router.get(
  '/:vendorId',
  [param('vendorId').trim().notEmpty()],
  validate,
  getVendorDashboard
);

// GET /api/vendor/:vendorId/tokens — token queue
router.get('/:vendorId/tokens', getVendorTokenQueue);

// PUT /api/token/:tokenId — update token status
// Note: Mounted on /api/token in server.js; kept here for reference,
// actual route registered in this file via a separate express.Router() below.

// POST /api/vendor/stock
router.post(
  '/stock',
  [
    body('vendorId').trim().notEmpty().withMessage('Vendor ID required'),
    body('item').isIn(['rice', 'wheat', 'sugar', 'kerosene', 'dal']).withMessage('Invalid item'),
    body('quantity').isFloat({ min: 0 }).withMessage('Quantity must be >= 0'),
  ],
  validate,
  updateStock
);

// POST /api/vendor/feedback
router.post(
  '/feedback',
  [
    body('vendorId').trim().notEmpty(),
    body('month')
      .trim()
      .matches(/^\d{4}-\d{2}$/)
      .withMessage('Month must be YYYY-MM'),
    body('stockStatus').isIn(['adequate', 'low', 'critical']),
  ],
  validate,
  submitVendorFeedback
);

module.exports = router;
