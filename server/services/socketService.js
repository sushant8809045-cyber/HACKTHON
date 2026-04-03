/**
 * services/socketService.js
 * Socket.io event emission helpers.
 *
 * Usage in controllers:
 *   const { emitNewToken, emitTokenCompleted, emitStockUpdated } = require('../services/socketService');
 *   emitNewToken(req.app.get('io'), tokenData);
 *
 * The io instance is attached to the Express app in server.js:
 *   app.set('io', io);
 */

/**
 * Emits a "newToken" event to all vendors/admins listening.
 * Emits to:
 *   - Room "vendor:{vendorId}"  — vendor dashboard
 *   - Room "admin"              — admin dashboard
 *
 * @param {import('socket.io').Server} io
 * @param {object} tokenData - The newly created token document
 */
function emitNewToken(io, tokenData) {
  const payload = {
    event: 'newToken',
    tokenId: tokenData.tokenId,
    vendorId: tokenData.vendorId,
    userAadhar: tokenData.userAadhar,
    slot: tokenData.slot,
    status: tokenData.status,
    createdAt: tokenData.createdAt,
  };

  io.to(`vendor:${tokenData.vendorId}`).emit('newToken', payload);
  io.to('admin').emit('newToken', payload);

  console.log(`[Socket] newToken emitted → vendor:${tokenData.vendorId}`);
}

/**
 * Emits a "tokenCompleted" event after a token is served.
 *
 * @param {import('socket.io').Server} io
 * @param {object} tokenData - Updated token document
 */
function emitTokenCompleted(io, tokenData) {
  const payload = {
    event: 'tokenCompleted',
    tokenId: tokenData.tokenId,
    vendorId: tokenData.vendorId,
    userAadhar: tokenData.userAadhar,
    completedAt: tokenData.completedAt || new Date(),
  };

  io.to(`vendor:${tokenData.vendorId}`).emit('tokenCompleted', payload);
  io.to(`user:${tokenData.userAadhar}`).emit('tokenCompleted', payload);
  io.to('admin').emit('tokenCompleted', payload);

  console.log(`[Socket] tokenCompleted emitted → ${tokenData.tokenId}`);
}

/**
 * Emits a "stockUpdated" event after vendor stock changes.
 *
 * @param {import('socket.io').Server} io
 * @param {string} vendorId
 * @param {object} stock - Updated stock snapshot
 */
function emitStockUpdated(io, vendorId, stock) {
  const payload = {
    event: 'stockUpdated',
    vendorId,
    stock,
    updatedAt: new Date(),
  };

  io.to(`vendor:${vendorId}`).emit('stockUpdated', payload);
  io.to('government').emit('stockUpdated', payload);
  io.to('admin').emit('stockUpdated', payload);

  console.log(`[Socket] stockUpdated emitted → vendor:${vendorId}`);
}

/**
 * Emits a "fraudAlert" event to the admin room.
 *
 * @param {import('socket.io').Server} io
 * @param {object} logData - Admin log document
 */
function emitFraudAlert(io, logData) {
  io.to('admin').emit('fraudAlert', {
    event: 'fraudAlert',
    ...logData,
  });

  console.log(`[Socket] fraudAlert emitted → admin`);
}

module.exports = {
  emitNewToken,
  emitTokenCompleted,
  emitStockUpdated,
  emitFraudAlert,
};
