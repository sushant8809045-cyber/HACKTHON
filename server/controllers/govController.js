/**
 * controllers/govController.js
 * Government dashboard  — analytics, heatmap, and system-wide stats.
 * Read-only operations. No mutations.
 */

const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Token = require('../models/Token');
const Feedback = require('../models/Feedback');
const VendorFeedback = require('../models/VendorFeedback');

const { sendSuccess, sendError } = require('../utils/apiResponse');

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/gov/dashboard
// ──────────────────────────────────────────────────────────────────────────────

/**
 * High-level national/state stats for the government portal.
 */
async function getGovDashboard(req, res, next) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [
      totalUsers,
      totalVendors,
      activeVendors,
      totalTokens,
      tokensToday,
      completedToday,
      weeklyTokens,
    ] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Vendor.countDocuments(),
      Vendor.countDocuments({ isActive: true }),
      Token.countDocuments(),
      Token.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } }),
      Token.countDocuments({ status: 'completed', createdAt: { $gte: today, $lt: tomorrow } }),
      Token.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    ]);

    // Category breakdown of citizens
    const categoryBreakdown = await User.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    // Daily token trend (last 7 days)
    const dailyTrend = await Token.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return sendSuccess(res, {
      message: 'Government dashboard data',
      data: {
        overview: { totalUsers, totalVendors, activeVendors, totalTokens },
        today: { tokensToday, completedToday },
        weeklyTokens,
        categoryBreakdown,
        dailyTrend,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/gov/feedback
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Aggregated citizen feedback analytics:
 * - Average rating per vendor
 * - Sentiment distribution
 * - Top complaints
 */
async function getFeedbackAnalytics(req, res, next) {
  try {
    // Average rating per vendor
    const vendorRatings = await Feedback.aggregate([
      {
        $group: {
          _id: '$vendorId',
          avgRating: { $avg: '$rating' },
          totalFeedback: { $sum: 1 },
          positive: { $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] } },
          negative: { $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] } },
          neutral: { $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] } },
        },
      },
      {
        $addFields: {
          avgRating: { $round: ['$avgRating', 2] },
          sentimentRatio: {
            $round: [{ $divide: ['$positive', { $max: ['$totalFeedback', 1] }] }, 2],
          },
        },
      },
      { $sort: { avgRating: 1 } }, // Worst first for government attention
    ]);

    // Overall sentiment distribution
    const sentimentDist = await Feedback.aggregate([
      { $group: { _id: '$sentiment', count: { $sum: 1 } } },
    ]);

    // Low-rated feedback (complaints) - last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const complaints = await Feedback.find({
      rating: { $lte: 2 },
      createdAt: { $gte: thirtyDaysAgo },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return sendSuccess(res, {
      message: 'Feedback analytics',
      data: { vendorRatings, sentimentDist, complaints },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/gov/heatmap
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns geo-coordinates of all vendors enriched with:
 * - Today's token count (intensity for heatmap)
 * - Stock criticality
 * - Avg rating
 */
async function getHeatmapData(req, res, next) {
  try {
    const vendors = await Vendor.find({ isActive: true }).select('-password').lean();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const heatmapPoints = await Promise.all(
      vendors.map(async (vendor) => {
        const tokenCount = await Token.countDocuments({
          vendorId: vendor.vendorId,
          createdAt: { $gte: today, $lt: tomorrow },
        });

        // Identify critical stock items
        const criticalStock = Object.entries(vendor.stock || {})
          .filter(([, qty]) => qty < 50)
          .map(([item]) => item);

        return {
          vendorId: vendor.vendorId,
          shopName: vendor.shopName,
          location: vendor.location,
          coordinates: vendor.coordinates,
          rating: vendor.rating || 0,
          tokenIntensity: tokenCount,   // Use as heatmap weight
          criticalStock,
          stock: vendor.stock,
        };
      })
    );

    return sendSuccess(res, {
      message: 'Heatmap data',
      data: heatmapPoints,
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/gov/vendor-reports
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns consolidated monthly vendor operational reports.
 */
async function getVendorReports(req, res, next) {
  try {
    const { month } = req.query; // e.g. "2024-03"
    const filter = {};
    if (month) filter.month = month;

    const reports = await VendorFeedback.find(filter).sort({ createdAt: -1 }).lean();

    // Summaries
    const critical = reports.filter((r) => r.stockStatus === 'critical').length;
    const low = reports.filter((r) => r.stockStatus === 'low').length;

    return sendSuccess(res, {
      message: 'Vendor reports',
      data: { reports, summary: { critical, low, adequate: reports.length - critical - low } },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getGovDashboard, getFeedbackAnalytics, getHeatmapData, getVendorReports };
