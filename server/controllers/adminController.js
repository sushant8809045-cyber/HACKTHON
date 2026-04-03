/**
 * controllers/adminController.js
 * Admin operations:
 *  - Fraud detection & logs
 *  - System health
 *  - Manual fraud check trigger
 *  - Log resolution
 */

const Token = require('../models/Token');
const AdminLog = require('../models/AdminLog');
const User = require('../models/User');
const Vendor = require('../models/Vendor');

const { sendSuccess, sendError } = require('../utils/apiResponse');
const { emitFraudAlert } = require('../services/socketService');

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/admin/logs
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Returns paginated admin logs, filtered by type/severity.
 */
async function getAdminLogs(req, res, next) {
  try {
    const { type, severity, resolved, limit = 50, page = 1 } = req.query;

    const filter = {};
    if (type) filter.type = type;
    if (severity) filter.severity = severity;
    if (resolved !== undefined) filter.resolved = resolved === 'true';

    const logs = await AdminLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .lean();

    const total = await AdminLog.countDocuments(filter);

    return sendSuccess(res, {
      message: `${logs.length} logs found`,
      data: { logs, pagination: { total, page: parseInt(page), limit: parseInt(limit) } },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// POST /api/admin/check
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Runs a comprehensive fraud detection sweep across the database.
 *
 * Checks:
 *  1. Duplicate tokens — same user has multiple active tokens at the same slot
 *  2. Abnormal activity — user booked > 5 tokens in the last 24 hours
 *  3. Vendor stock anomaly — completed tokens consumed more than available stock
 *
 * All detected anomalies are saved as AdminLog records and emitted via Socket.io.
 */
async function triggerFraudCheck(req, res, next) {
  try {
    const alerts = [];
    const io = req.app.get('io');

    // ── Check 1: Duplicate active tokens ───────────────────────────────────
    const duplicates = await Token.aggregate([
      { $match: { status: { $in: ['pending', 'serving'] } } },
      {
        $group: {
          _id: { userAadhar: '$userAadhar', vendorId: '$vendorId', slot: '$slot' },
          count: { $sum: 1 },
          tokenIds: { $push: '$tokenId' },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ]);

    for (const dup of duplicates) {
      const log = await AdminLog.create({
        type: 'fraud',
        severity: 'high',
        message: `Duplicate tokens detected for user ${dup._id.userAadhar} at vendor ${dup._id.vendorId} slot ${dup._id.slot}. Tokens: ${dup.tokenIds.join(', ')}`,
        entityType: 'user',
        entityId: dup._id.userAadhar,
        meta: dup,
      });
      alerts.push(log);
      if (io) emitFraudAlert(io, log.toObject());
    }

    // ── Check 2: Abnormal booking activity (>5 tokens in 24h) ──────────────
    const twentyFourHoursAgo = new Date();
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

    const heavyUsers = await Token.aggregate([
      { $match: { createdAt: { $gte: twentyFourHoursAgo } } },
      { $group: { _id: '$userAadhar', count: { $sum: 1 }, tokenIds: { $push: '$tokenId' } } },
      { $match: { count: { $gt: 5 } } },
    ]);

    for (const heavy of heavyUsers) {
      const log = await AdminLog.create({
        type: 'fraud',
        severity: 'critical',
        message: `Abnormal activity: User ${heavy._id} booked ${heavy.count} tokens in the last 24 hours. Tokens: ${heavy.tokenIds.join(', ')}`,
        entityType: 'user',
        entityId: heavy._id,
        meta: heavy,
      });
      alerts.push(log);
      if (io) emitFraudAlert(io, log.toObject());
    }

    // ── Check 3: Vendors with very low stock but high completions ──────────
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const vendors = await Vendor.find({ isActive: true }).lean();
    for (const vendor of vendors) {
      const completedToday = await Token.countDocuments({
        vendorId: vendor.vendorId,
        status: 'completed',
        createdAt: { $gte: today, $lt: tomorrow },
      });

      // If a vendor completed many tokens but stock appears untouched (manual tampering)
      const totalStock = Object.values(vendor.stock).reduce((s, v) => s + v, 0);
      if (completedToday > 20 && totalStock > 10000) {
        const log = await AdminLog.create({
          type: 'warning',
          severity: 'medium',
          message: `Vendor ${vendor.vendorId} completed ${completedToday} tokens today but reports unusually high stock (${totalStock} kg total). Possible data discrepancy.`,
          entityType: 'vendor',
          entityId: vendor.vendorId,
          meta: { completedToday, totalStock, stock: vendor.stock },
        });
        alerts.push(log);
        if (io) emitFraudAlert(io, log.toObject());
      }
    }

    return sendSuccess(res, {
      message: `Fraud check complete. ${alerts.length} alert(s) generated.`,
      data: { alertCount: alerts.length, alerts },
    });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// PATCH /api/admin/logs/:logId/resolve
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Marks an admin log as resolved.
 */
async function resolveLog(req, res, next) {
  try {
    const { logId } = req.params;

    const log = await AdminLog.findByIdAndUpdate(
      logId,
      { resolved: true },
      { new: true }
    ).lean();

    if (!log) {
      return sendError(res, { status: 404, message: 'Log not found.' });
    }

    return sendSuccess(res, { message: 'Log resolved', data: log });
  } catch (err) {
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// GET /api/admin/stats
// ──────────────────────────────────────────────────────────────────────────────

/**
 * System-wide stats for admin health dashboard.
 */
async function getSystemStats(req, res, next) {
  try {
    const [users, vendors, tokens, logs] = await Promise.all([
      User.countDocuments(),
      Vendor.countDocuments(),
      Token.countDocuments(),
      AdminLog.countDocuments({ resolved: false }),
    ]);

    const fraudLogs = await AdminLog.countDocuments({ type: 'fraud', resolved: false });
    const criticalLogs = await AdminLog.countDocuments({ severity: 'critical', resolved: false });

    return sendSuccess(res, {
      message: 'System stats',
      data: { users, vendors, tokens, unresolvedLogs: logs, fraudLogs, criticalLogs },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAdminLogs, triggerFraudCheck, resolveLog, getSystemStats };
