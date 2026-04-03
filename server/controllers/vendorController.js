/**
 * controllers/vendorController.js
 * Vendor-side operations:
 *  - Dashboard (stock + queue summary)
 *  - Token queue
 *  - Token status update (serving / completed)
 *  - Stock management
 *  - Monthly operational feedback
 */

const Vendor = require('../models/Vendor');
const Token = require('../models/Token');
const VendorFeedback = require('../models/VendorFeedback');
const AdminLog = require('../models/AdminLog');
const User = require('../models/User');

const { sendSuccess, sendError } = require('../utils/apiResponse');
const { emitTokenCompleted, emitStockUpdated } = require('../services/socketService');
const { sendEmail } = require('../services/emailService');

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/vendor/:vendorId
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Vendor dashboard:
 *  - Vendor profile + current stock
 *  - Live token counts (pending, serving, completed today)
 */
async function getVendorDashboard(req, res, next) {
  try {
    const { vendorId } = req.params;

    const vendor = await Vendor.findOne({ vendorId }).select('-password').lean();
    if (!vendor) {
      return sendError(res, { status: 404, message: 'Vendor not found.' });
    }

    // Today's boundary
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [pendingCount, servingCount, completedCount] = await Promise.all([
      Token.countDocuments({ vendorId, status: 'pending', createdAt: { $gte: today, $lt: tomorrow } }),
      Token.countDocuments({ vendorId, status: 'serving', createdAt: { $gte: today, $lt: tomorrow } }),
      Token.countDocuments({ vendorId, status: 'completed', createdAt: { $gte: today, $lt: tomorrow } }),
    ]);

    // Next 5 pending tokens (FIFO)
    const nextTokens = await Token.find({ vendorId, status: 'pending' })
      .sort({ createdAt: 1 })
      .limit(5)
      .lean();

    return sendSuccess(res, {
      message: 'Vendor dashboard data',
      data: {
        vendor,
        tokenStats: { pendingCount, servingCount, completedCount },
        nextTokens,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/vendor/:vendorId/tokens
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns the full token queue for a vendor, optionally filtered by status/slot.
 * Default: all pending tokens sorted FIFO.
 */
async function getVendorTokenQueue(req, res, next) {
  try {
    const { vendorId } = req.params;
    const { status = 'pending', slot } = req.query;

    const filter = { vendorId, status };
    if (slot) filter.slot = slot;

    const tokens = await Token.find(filter).sort({ createdAt: 1 }).lean();

    return sendSuccess(res, {
      message: `${tokens.length} tokens in queue`,
      data: { tokens, count: tokens.length },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// PUT /api/token/:tokenId
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Updates a token's status:
 *  pending   → serving    (vendor calls next customer)
 *  serving   → completed  (ration dispensed)
 *
 * On completion:
 *  ✅ Deducts stock based on token's items
 *  ✅ Logs transaction
 *  ✅ Emits tokenCompleted socket event
 */
async function updateTokenStatus(req, res, next) {
  try {
    const { tokenId } = req.params;
    const { status } = req.body;

    if (!['serving', 'completed', 'cancelled'].includes(status)) {
      return sendError(res, {
        status: 400,
        message: 'Status must be "serving", "completed", or "cancelled".',
      });
    }

    const token = await Token.findOne({ tokenId });
    if (!token) {
      return sendError(res, { status: 404, message: 'Token not found.' });
    }

    // Guard against backward transitions
    const lifecycle = { pending: 0, serving: 1, completed: 2, cancelled: 2 };
    if (lifecycle[status] < lifecycle[token.status]) {
      return sendError(res, {
        status: 400,
        message: `Cannot move from "${token.status}" to "${status}".`,
      });
    }

    token.status = status;
    if (status === 'completed') token.completedAt = new Date();
    await token.save();

    // ── Email Notification on "serving" ──────────────────────────────
    if (status === 'serving') {
      const user = await User.findOne({ aadhar: token.userAadhar });
      if (user && user.email) {
        const subject = 'Your Ration Turn has Arrived!';
        const text = `Hello ${user.name},\n\nYour token (${token.tokenId}) is now being served. Please proceed to the vendor counter to collect your ration.\n\nThank you,\nAnnadarpan System`;
        sendEmail(user.email, subject, text).catch(err => console.error('Failed to send email:', err));
      }
    }

    // ── Stock deduction on completion ────────────────────────────────
    if (status === 'completed') {
      const vendor = await Vendor.findOne({ vendorId: token.vendorId });
      if (vendor) {
        const items = token.items || {};

        // Deduct each item, ensuring stock doesn't go below 0
        const stockUpdate = {};
        for (const [item, qty] of Object.entries(items)) {
          if (qty > 0 && vendor.stock[item] !== undefined) {
            const deducted = Math.min(vendor.stock[item], qty);
            vendor.stock[item] = Math.max(vendor.stock[item] - deducted, 0);
            stockUpdate[item] = vendor.stock[item];
          }
        }

        await vendor.save();

        // Emit real-time stock update
        const io = req.app.get('io');
        if (io) emitStockUpdated(io, token.vendorId, vendor.stock.toObject());

        // Log transaction for audit trail
        await AdminLog.create({
          type: 'info',
          severity: 'low',
          message: `Token ${tokenId} completed. Stock deducted: ${JSON.stringify(items)}`,
          entityType: 'token',
          entityId: tokenId,
          meta: { vendorId: token.vendorId, items, remainingStock: vendor.stock },
        });
      }

      // Emit token completed event to citizen & admin
      const io = req.app.get('io');
      if (io) emitTokenCompleted(io, token);
    }

    return sendSuccess(res, {
      message: `Token status updated to "${status}"`,
      data: token,
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/vendor/stock
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Updates stock level for a specific item.
 * Body: { vendorId, item, quantity }
 */
async function updateStock(req, res, next) {
  try {
    const { vendorId, item, quantity } = req.body;

    const validItems = ['rice', 'wheat', 'sugar', 'kerosene', 'dal'];
    if (!validItems.includes(item)) {
      return sendError(res, {
        status: 400,
        message: `Invalid item. Valid items: ${validItems.join(', ')}`,
      });
    }

    if (typeof quantity !== 'number' || quantity < 0) {
      return sendError(res, { status: 400, message: 'Quantity must be a non-negative number.' });
    }

    const vendor = await Vendor.findOne({ vendorId });
    if (!vendor) {
      return sendError(res, { status: 404, message: 'Vendor not found.' });
    }

    vendor.stock[item] = quantity;
    await vendor.save();

    // Log stock update
    await AdminLog.create({
      type: 'info',
      severity: 'low',
      message: `Stock updated for vendor ${vendorId}: ${item} = ${quantity} kg`,
      entityType: 'vendor',
      entityId: vendorId,
      meta: { item, quantity },
    });

    // Real-time notification
    const io = req.app.get('io');
    if (io) emitStockUpdated(io, vendorId, vendor.stock.toObject());

    return sendSuccess(res, {
      message: `Stock for ${item} updated to ${quantity} kg`,
      data: { vendorId, stock: vendor.stock },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/vendor/feedback
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Vendor submits monthly operational feedback to the government.
 */
async function submitVendorFeedback(req, res, next) {
  try {
    const { vendorId, month, stockStatus, shortageItems, demandMet, comments } = req.body;

    const vendor = await Vendor.findOne({ vendorId }).lean();
    if (!vendor) {
      return sendError(res, { status: 404, message: 'Vendor not found.' });
    }

    // Upsert: one report per vendor per month
    const feedback = await VendorFeedback.findOneAndUpdate(
      { vendorId, month },
      { stockStatus, shortageItems, demandMet, comments },
      { upsert: true, new: true, runValidators: true }
    );

    // If critical, log for government/admin
    if (stockStatus === 'critical') {
      await AdminLog.create({
        type: 'warning',
        severity: 'high',
        message: `Critical stock status reported by vendor ${vendorId} for ${month}. Shortage: ${shortageItems?.join(', ')}`,
        entityType: 'vendor',
        entityId: vendorId,
        meta: { month, shortageItems, demandMet },
      });
    }

    return sendSuccess(res, {
      status: 201,
      message: 'Vendor feedback submitted',
      data: feedback,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getVendorDashboard,
  getVendorTokenQueue,
  updateTokenStatus,
  updateStock,
  submitVendorFeedback,
};
