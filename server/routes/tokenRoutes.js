/**
 * routes/tokenRoutes.js
 * Token status update — shared between vendor and admin.
 */

const express = require('express');
const { body, param } = require('express-validator');
const router = express.Router();

const { updateTokenStatus } = require('../controllers/vendorController');
const validate = require('../middlewares/validate');

// PUT /api/token/:tokenId
router.put(
  '/:tokenId',
  [
    param('tokenId').trim().notEmpty().withMessage('Token ID required'),
    body('status')
      .isIn(['serving', 'completed', 'cancelled'])
      .withMessage('Status must be serving, completed, or cancelled'),
  ],
  validate,
  updateTokenStatus
);

module.exports = router;
