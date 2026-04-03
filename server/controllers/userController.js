/**
 * controllers/userController.js
 * Handles citizen (user) related operations:
 *  - Dashboard data
 *  - Vendor listing
 *  - AI vendor recommendations
 *  - Token booking
 *  - Token history
 *  - Citizen feedback submission
 */

const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Token = require('../models/Token');
const Feedback = require('../models/Feedback');
const AdminLog = require('../models/AdminLog');

const { generateTokenId } = require('../utils/tokenGenerator');
const { generateQrPayload } = require('../utils/qrGenerator');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { analyzeSentiment, getRecommendedVendors } = require('../services/aiService');
const { emitNewToken } = require('../services/socketService');
const { sendEmail } = require('../services/emailService');

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/user/register
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Registers a new citizen and sends a welcome email.
 */
async function registerUser(req, res, next) {
  try {
    const { aadhar, name, phone, email, rationCardNo, category, address, familyMembers } = req.body;

    const existingUser = await User.findOne({ aadhar });
    if (existingUser) {
      return sendError(res, { status: 409, message: 'Citizen with this Aadhar already exists.' });
    }

    const newUser = await User.create({
      aadhar,
      name,
      phone,
      email,
      rationCardNo,
      category: category || 'BPL',
      address,
      familyMembers: familyMembers || [],
    });

    if (email) {
      const subject = 'Welcome to Annadarpan!';
      const text = `Hello ${name},\n\nYou have successfully registered for the Annadarpan Public Distribution System.\nYour Ration Card Number is: ${rationCardNo}\n\nYou can now log in using your Aadhar to view and book your ration collection slot.\n\nThank you,\nAnnadarpan System`;
      sendEmail(email, subject, text).catch(err => console.error('Failed to send welcome email:', err));
    }

    return sendSuccess(res, {
      status: 201,
      message: 'Citizen registered successfully',
      data: newUser,
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/user/:aadhar
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns the citizen dashboard:
 * user profile, recent tokens, stats.
 */
async function getUserDashboard(req, res, next) {
  try {
    const { aadhar } = req.params;

    const user = await User.findOne({ aadhar }).lean();
    if (!user) {
      return sendError(res, { status: 404, message: 'Citizen not found.' });
    }

    // Recent token history (last 10)
    const recentTokens = await Token.find({ userAadhar: aadhar })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    // Stats
    const totalTokens = await Token.countDocuments({ userAadhar: aadhar });
    const completedTokens = await Token.countDocuments({ userAadhar: aadhar, status: 'completed' });

    return sendSuccess(res, {
      message: 'Dashboard data fetched',
      data: {
        user,
        recentTokens,
        stats: { totalTokens, completedTokens, pendingTokens: totalTokens - completedTokens },
      },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/vendors
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Lists all active vendors with their current stock.
 */
async function getAllVendors(req, res, next) {
  try {
    const vendors = await Vendor.find({ isActive: true })
      .select('-password')
      .lean();

    return sendSuccess(res, {
      message: `${vendors.length} vendors found`,
      data: vendors,
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/vendors/recommended
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns AI-ranked vendors based on rating, stock, and crowd.
 */
async function getRecommendedVendorsHandler(req, res, next) {
  try {
    const vendors = await getRecommendedVendors();

    return sendSuccess(res, {
      message: 'AI-recommended vendors',
      data: vendors,
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/token/book
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Books a new ration collection token for a citizen.
 *
 * Business rules enforced:
 *  ✅ User must exist
 *  ✅ Vendor must exist and be active
 *  ✅ No duplicate active token for same user+vendor+slot
 *  ✅ Queue position computed
 *  ✅ QR payload generated
 *  ✅ Real-time event emitted
 */
async function bookToken(req, res, next) {
  try {
    const { aadhar, vendorId, members, items, slot, paymentMode } = req.body;

    // Validate citizen
    const user = await User.findOne({ aadhar }).lean();
    if (!user) {
      return sendError(res, { status: 404, message: 'Citizen not found.' });
    }

    // Validate vendor
    const vendor = await Vendor.findOne({ vendorId, isActive: true }).lean();
    if (!vendor) {
      return sendError(res, { status: 404, message: 'Vendor not found or inactive.' });
    }

    // Validate slot belongs to vendor
    if (!vendor.slots.includes(slot)) {
      return sendError(res, {
        status: 400,
        message: `Invalid slot. Available: ${vendor.slots.join(', ')}`,
      });
    }

    // Duplicate token guard
    const existing = await Token.findOne({
      userAadhar: aadhar,
      vendorId,
      slot,
      status: { $in: ['pending', 'serving'] },
    });
    if (existing) {
      return sendError(res, {
        status: 409,
        message: `Active token ${existing.tokenId} already exists for this slot.`,
        error: 'DUPLICATE_TOKEN',
      });
    }

    // FIFO queue position
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const queuePosition =
      (await Token.countDocuments({
        vendorId,
        slot,
        status: { $in: ['pending', 'serving'] },
        createdAt: { $gte: today, $lt: tomorrow },
      })) + 1;

    // Create token
    const tokenId = generateTokenId();
    const token = await Token.create({
      tokenId,
      userAadhar: aadhar,
      vendorId,
      members: members || [],
      items: items || {},
      slot,
      paymentMode: paymentMode || 'cash',
      status: 'pending',
      queuePosition,
    });

    // Generate QR payload for frontend
    const qrPayload = generateQrPayload(token);

    // Emit real-time event
    const io = req.app.get('io');
    if (io) emitNewToken(io, token);

    return sendSuccess(res, {
      status: 201,
      message: 'Token booked successfully',
      data: { token, qrPayload, queuePosition },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/token/user/:aadhar
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns all tokens for a citizen, sorted newest first.
 */
async function getUserTokens(req, res, next) {
  try {
    const { aadhar } = req.params;
    const { status, limit = 20, page = 1 } = req.query;

    const filter = { userAadhar: aadhar };
    if (status) filter.status = status;

    const tokens = await Token.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .lean();

    const total = await Token.countDocuments(filter);

    return sendSuccess(res, {
      message: `${tokens.length} tokens found`,
      data: { tokens, pagination: { total, page: parseInt(page), limit: parseInt(limit) } },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/feedback
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Submits citizen feedback with auto sentiment analysis.
 * Also updates the vendor's average rating.
 */
async function submitFeedback(req, res, next) {
  try {
    const { userId, vendorId, tokenId, rating, quality, service, comment } = req.body;

    // Run sentiment analysis
    const { sentiment, score } = analyzeSentiment(comment, rating);

    // Save feedback
    const feedback = await Feedback.create({
      userId,
      vendorId,
      tokenId,
      rating,
      quality,
      service,
      comment,
      sentiment,
      sentimentScore: score,
    });

    // Update vendor average rating
    const allFeedbacks = await Feedback.find({ vendorId }).lean();
    const avgRating =
      allFeedbacks.reduce((sum, f) => sum + f.rating, 0) / allFeedbacks.length;

    await Vendor.findOneAndUpdate(
      { vendorId },
      { rating: parseFloat(avgRating.toFixed(2)), totalRatings: allFeedbacks.length }
    );

    // Log negative feedback for admin
    if (sentiment === 'negative' && rating <= 2) {
      await AdminLog.create({
        type: 'warning',
        severity: 'medium',
        message: `Negative feedback received for vendor ${vendorId}. Rating: ${rating}. Comment: "${comment}"`,
        entityType: 'vendor',
        entityId: vendorId,
        meta: { feedbackId: feedback._id },
      });
    }

    return sendSuccess(res, {
      status: 201,
      message: 'Feedback submitted successfully',
      data: { feedback, sentiment, sentimentScore: score },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  registerUser,
  getUserDashboard,
  getAllVendors,
  getRecommendedVendorsHandler,
  bookToken,
  getUserTokens,
  submitFeedback,
};
