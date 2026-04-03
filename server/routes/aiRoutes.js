/**
 * routes/aiRoutes.js
 * AI prediction engine endpoints.
 */

const express = require('express');
const { body, param } = require('express-validator');
const router = express.Router();

const {
  crowdPrediction,
  slotRecommendation,
  demandPrediction,
  sentimentAnalysis,
  recommendVendors,
} = require('../controllers/aiController');

const validate = require('../middlewares/validate');

// GET /api/ai/crowd/:vendorId/:slot
// slot must be URL-encoded, e.g. "09%3A00-10%3A00"
router.get('/crowd/:vendorId/:slot', crowdPrediction);

// GET /api/ai/slot/:vendorId
router.get('/slot/:vendorId', slotRecommendation);

// GET /api/ai/demand/:vendorId
router.get('/demand/:vendorId', demandPrediction);

// POST /api/ai/sentiment
router.post(
  '/sentiment',
  [
    body('comment').notEmpty().withMessage('Comment required'),
    body('rating').optional().isInt({ min: 1, max: 5 }),
  ],
  validate,
  sentimentAnalysis
);

// GET /api/ai/recommend-vendors
router.get('/recommend-vendors', recommendVendors);

module.exports = router;
