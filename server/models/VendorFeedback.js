/**
 * models/VendorFeedback.js
 * Monthly operational feedback submitted by vendors to the government.
 */

const mongoose = require('mongoose');

const vendorFeedbackSchema = new mongoose.Schema(
  {
    vendorId: {
      type: String,
      required: [true, 'Vendor ID is required'],
      trim: true,
    },

    // "2024-03" format for easy monthly grouping
    month: {
      type: String,
      required: [true, 'Month is required'],
      trim: true,
      match: [/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format'],
    },

    // "adequate" | "low" | "critical"
    stockStatus: {
      type: String,
      enum: ['adequate', 'low', 'critical'],
      required: [true, 'Stock status is required'],
    },

    // Items reported short  e.g. ["rice", "wheat"]
    shortageItems: {
      type: [String],
      default: [],
    },

    // Estimated demand vs received quantity
    demandMet: {
      type: Number, // percentage 0–100
      min: 0,
      max: 100,
    },

    comments: {
      type: String,
      maxlength: 1000,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

vendorFeedbackSchema.index({ vendorId: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('VendorFeedback', vendorFeedbackSchema);
