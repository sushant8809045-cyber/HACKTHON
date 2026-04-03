/**
 * models/Feedback.js
 * Citizen feedback on a vendor visit.
 * Sentiment is auto-computed by the AI service.
 */

const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'User ID / Aadhar is required'],
      trim: true,
    },

    vendorId: {
      type: String,
      required: [true, 'Vendor ID is required'],
      trim: true,
    },

    // Token associated with this feedback
    tokenId: {
      type: String,
      trim: true,
    },

    // 1–5 star rating
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
    },

    // "good" | "average" | "poor"
    quality: {
      type: String,
      enum: ['good', 'average', 'poor'],
    },

    // "good" | "average" | "poor"
    service: {
      type: String,
      enum: ['good', 'average', 'poor'],
    },

    comment: {
      type: String,
      maxlength: [500, 'Comment cannot exceed 500 characters'],
      trim: true,
    },

    // Auto-filled by AI sentiment analysis service
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'negative'],
      default: 'neutral',
    },

    // Confidence score from sentiment analysis (0–1)
    sentimentScore: {
      type: Number,
      min: 0,
      max: 1,
    },
  },
  {
    timestamps: true,
  }
);

feedbackSchema.index({ vendorId: 1 });
feedbackSchema.index({ userId: 1 });
feedbackSchema.index({ sentiment: 1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
