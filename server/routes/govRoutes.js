/**
 * routes/govRoutes.js
 * Government analytics endpoints (read-only).
 */

const express = require('express');
const router = express.Router();

const {
  getGovDashboard,
  getFeedbackAnalytics,
  getHeatmapData,
  getVendorReports,
} = require('../controllers/govController');

// GET /api/gov/dashboard
router.get('/dashboard', getGovDashboard);

// GET /api/gov/feedback
router.get('/feedback', getFeedbackAnalytics);

// GET /api/gov/heatmap
router.get('/heatmap', getHeatmapData);

// GET /api/gov/vendor-reports?month=2024-03
router.get('/vendor-reports', getVendorReports);

module.exports = router;
