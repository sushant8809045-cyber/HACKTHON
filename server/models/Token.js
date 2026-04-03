/**
 * models/Token.js
 * Booking token for citizens visiting a vendor slot.
 * FIFO queue is maintained via createdAt ordering.
 */

const mongoose = require('mongoose');

const itemsSchema = new mongoose.Schema(
  {
    rice: { type: Number, default: 0, min: 0 },
    wheat: { type: Number, default: 0, min: 0 },
    sugar: { type: Number, default: 0, min: 0 },
    kerosene: { type: Number, default: 0, min: 0 },
    dal: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const tokenSchema = new mongoose.Schema(
  {
    // Human-readable unique token identifier e.g. "TKN-20240403-0001"
    tokenId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    userAadhar: {
      type: String,
      required: [true, 'User aadhar is required'],
      trim: true,
    },

    vendorId: {
      type: String,
      required: [true, 'Vendor ID is required'],
      trim: true,
    },

    // Members who will collect the ration
    members: {
      type: [String],
      default: [],
    },

    // Quantities in kg
    items: {
      type: itemsSchema,
      default: () => ({}),
    },

    // e.g. "10:00-11:00"
    slot: {
      type: String,
      required: [true, 'Slot is required'],
    },

    // FIFO lifecycle stages
    status: {
      type: String,
      enum: ['pending', 'serving', 'completed', 'cancelled'],
      default: 'pending',
    },

    paymentMode: {
      type: String,
      enum: ['cash', 'upi', 'card', 'subsidized'],
      default: 'cash',
    },

    // Populated when status → completed
    completedAt: {
      type: Date,
    },

    // Queue position at the time of booking (for display)
    queuePosition: {
      type: Number,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index: fast lookup for "does this user already have an active token?"
tokenSchema.index({ userAadhar: 1, vendorId: 1, slot: 1 });

// Vendor queue queries (FIFO by status)
tokenSchema.index({ vendorId: 1, status: 1, createdAt: 1 });

// Fast citizen token history lookup
tokenSchema.index({ userAadhar: 1, createdAt: -1 });

// Fast individual token lookup
tokenSchema.index({ tokenId: 1 });

module.exports = mongoose.model('Token', tokenSchema);
