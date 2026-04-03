/**
 * models/AdminLog.js
 * Audit log for all admin-level events including fraud alerts,
 * system warnings, and transaction anomalies.
 */

const mongoose = require('mongoose');

const adminLogSchema = new mongoose.Schema(
  {
    // "fraud" | "warning" | "info" | "error"
    type: {
      type: String,
      enum: ['fraud', 'warning', 'info', 'error'],
      required: [true, 'Log type is required'],
    },

    message: {
      type: String,
      required: [true, 'Log message is required'],
      trim: true,
    },

    // "low" | "medium" | "high" | "critical"
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low',
    },

    // Additional metadata (flexible object)
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // Which entity triggered this log
    entityType: {
      type: String,
      enum: ['user', 'vendor', 'token', 'system'],
    },

    entityId: {
      type: String,
      trim: true,
    },

    resolved: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

adminLogSchema.index({ type: 1, severity: 1 });
adminLogSchema.index({ createdAt: -1 });
adminLogSchema.index({ resolved: 1 });

module.exports = mongoose.model('AdminLog', adminLogSchema);
