/**
 * controllers/aiController.js
 * Exposes AI prediction endpoints to the frontend.
 */

const { sendSuccess, sendError } = require('../utils/apiResponse');
const {
  predictCrowd,
  recommendSlot,
  predictDemand,
  analyzeSentiment,
  getRecommendedVendors,
} = require('../services/aiService');

// ── GET /api/ai/crowd/:vendorId/:slot ────────────────────────────────────────

async function crowdPrediction(req, res, next) {
  try {
    const { vendorId, slot } = req.params;
    const result = await predictCrowd(vendorId, decodeURIComponent(slot));
    return sendSuccess(res, {
      message: 'Crowd prediction',
      data: { vendorId, slot, ...result },
    });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/ai/slot/:vendorId ───────────────────────────────────────────────

async function slotRecommendation(req, res, next) {
  try {
    const { vendorId } = req.params;
    const result = await recommendSlot(vendorId);
    return sendSuccess(res, {
      message: 'Slot recommendation',
      data: { vendorId, ...result },
    });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/ai/demand/:vendorId ─────────────────────────────────────────────

async function demandPrediction(req, res, next) {
  try {
    const { vendorId } = req.params;
    const predictions = await predictDemand(vendorId);
    return sendSuccess(res, {
      message: 'Demand predictions',
      data: { vendorId, predictions },
    });
  } catch (err) {
    next(err);
  }
}

// ── POST /api/ai/sentiment ───────────────────────────────────────────────────

async function sentimentAnalysis(req, res, next) {
  try {
    const { comment, rating } = req.body;
    if (!comment) {
      return sendError(res, { status: 400, message: 'Comment is required.' });
    }
    const result = analyzeSentiment(comment, rating);
    return sendSuccess(res, {
      message: 'Sentiment analysis complete',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/ai/recommend-vendors ────────────────────────────────────────────

async function recommendVendors(req, res, next) {
  try {
    const vendors = await getRecommendedVendors();
    return sendSuccess(res, {
      message: 'AI vendor recommendations',
      data: vendors,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  crowdPrediction,
  slotRecommendation,
  demandPrediction,
  sentimentAnalysis,
  recommendVendors,
};
