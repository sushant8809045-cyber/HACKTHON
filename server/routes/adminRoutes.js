/**
 * routes/adminRoutes.js
 * Admin fraud detection and system management endpoints.
 */

const express = require('express');
const { param } = require('express-validator');
const router = express.Router();

const {
  getAdminLogs,
  triggerFraudCheck,
  resolveLog,
  getSystemStats,
} = require('../controllers/adminController');

const validate = require('../middlewares/validate');

// GET /api/admin/logs?type=fraud&severity=high&resolved=false
router.get('/logs', getAdminLogs);

// POST /api/admin/check — trigger full fraud sweep
router.post('/check', triggerFraudCheck);

// PATCH /api/admin/logs/:logId/resolve
router.patch(
  '/logs/:logId/resolve',
  [param('logId').isMongoId().withMessage('Invalid log ID')],
  validate,
  resolveLog
);

// GET /api/admin/stats
router.get('/stats', getSystemStats);

module.exports = router;
