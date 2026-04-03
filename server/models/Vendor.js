/**
 * models/Vendor.js
 * Mongoose model for Fair-Price Shop Vendors.
 */

const mongoose = require('mongoose');

const stockSchema = new mongoose.Schema(
  {
    rice: { type: Number, default: 0, min: 0 },
    wheat: { type: Number, default: 0, min: 0 },
    sugar: { type: Number, default: 0, min: 0 },
    kerosene: { type: Number, default: 0, min: 0 },
    dal: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const vendorSchema = new mongoose.Schema(
  {
    vendorId: {
      type: String,
      required: [true, 'Vendor ID is required'],
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: [true, 'Vendor name is required'],
      trim: true,
    },

    shopName: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true,
    },

    phone: {
      type: String,
      trim: true,
      match: [/^\d{10}$/, 'Phone must be 10 digits'],
    },

    // "City, State" or GeoJSON in future
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },

    // Optional geo coordinates for the heatmap API
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },

    // Grain stock in kilograms
    stock: {
      type: stockSchema,
      default: () => ({}),
    },

    // Plain-text password (hashed on save)
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },

    // Operational hours e.g. "08:00 - 14:00"
    operatingHours: {
      type: String,
      default: '09:00 - 17:00',
    },

    // Available booking slots
    slots: {
      type: [String],
      default: ['09:00-10:00', '10:00-11:00', '11:00-12:00', '14:00-15:00', '15:00-16:00'],
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    totalRatings: {
      type: Number,
      default: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

vendorSchema.index({ vendorId: 1 });
vendorSchema.index({ location: 1 });

module.exports = mongoose.model('Vendor', vendorSchema);
