/**
 * models/User.js
 * Mongoose model for Citizens registered in the PDS system.
 */

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    // Unique 12-digit Aadhar number (used as primary identifier)
    aadhar: {
      type: String,
      required: [true, 'Aadhar number is required'],
      unique: true,
      trim: true,
      match: [/^\d{12}$/, 'Aadhar must be a 12-digit number'],
    },

    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
    },

    phone: {
      type: String,
      trim: true,
      match: [/^\d{10}$/, 'Phone must be 10 digits'],
    },

    // Names / Aadhar IDs of all family members included in the ration card
    familyMembers: {
      type: [String],
      default: [],
    },

    rationCardNo: {
      type: String,
      required: [true, 'Ration card number is required'],
      unique: true,
      trim: true,
    },

    // APL / BPL / Antyodaya / PHH
    category: {
      type: String,
      enum: ['APL', 'BPL', 'Antyodaya', 'PHH'],
      default: 'BPL',
    },

    address: {
      type: String,
      trim: true,
    },

    // OTP store for authentication (not returned to client)
    otp: {
      code: { type: String, select: false },
      expiresAt: { type: Date, select: false },
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true, // adds createdAt, updatedAt
  }
);

// Index for fast aadhar lookups
userSchema.index({ aadhar: 1 });
userSchema.index({ rationCardNo: 1 });

module.exports = mongoose.model('User', userSchema);
