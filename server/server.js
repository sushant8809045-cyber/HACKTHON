/**
 * server.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Annadarpan — Smart AI-Integrated Public Distribution System
 * Main application entry point.
 *
 * Architecture:
 *   Express HTTP server
 *   ├── REST API routes (versioned under /api/*)
 *   └── Socket.io (real-time events for vendors, citizens, admins)
 *
 * To start:
 *   npm run dev    (development with nodemon)
 *   npm start      (production)
 * ─────────────────────────────────────────────────────────────────────────────
 */

'use strict';

// ── Environment ───────────────────────────────────────────────────────────────
require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server: SocketServer } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

// ── Route Imports ─────────────────────────────────────────────────────────────
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const vendorRoutes = require('./routes/vendorRoutes');
const tokenRoutes = require('./routes/tokenRoutes');
const govRoutes = require('./routes/govRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');

// ── Middleware Imports ────────────────────────────────────────────────────────
const errorHandler = require('./middlewares/errorHandler');

// ── App Setup ─────────────────────────────────────────────────────────────────
const app = express();
const httpServer = http.createServer(app);

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/annadarpan';

// ── CORS Configuration ────────────────────────────────────────────────────────
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '*').split(',').map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, Postman, mobile apps)
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS policy: ${origin} not allowed`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

// ── Body Parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Request Logger (development) ──────────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`→ ${req.method} ${req.path}`);
    next();
  });
}

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Annadarpan API',
    timestamp: new Date().toISOString(),
    mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api', userRoutes);          // /api/user, /api/vendors, /api/token/book, /api/feedback
app.use('/api/vendor', vendorRoutes); // /api/vendor/login, /api/vendor/:id, /api/vendor/stock ...
app.use('/api/token', tokenRoutes);   // /api/token/:tokenId  (status update)
app.use('/api/gov', govRoutes);       // /api/gov/dashboard, /api/gov/feedback ...
app.use('/api/admin', adminRoutes);   // /api/admin/logs, /api/admin/check ...
app.use('/api/ai', aiRoutes);         // /api/ai/crowd, /api/ai/sentiment ...

// ── Serve Static Frontend ──────────────────────────────────────────────────
const path = require('path');
app.use(express.static(path.join(__dirname, '../client')));

// ── 404 Handler (API routes) ──────────────────────────────────────────────────
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API Route ${req.method} ${req.path} not found`,
  });
});

// ── SPA Fallback (Frontend routes) ─────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// ── Global Error Handler (MUST be last) ───────────────────────────────────────
app.use(errorHandler);

// ── Socket.io Setup ───────────────────────────────────────────────────────────
const io = new SocketServer(httpServer, {
  cors: {
    origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
    methods: ['GET', 'POST'],
  },
});

// Attach io to app so controllers can emit events via req.app.get('io')
app.set('io', io);

/**
 * Socket connection handler.
 * Clients join role-specific rooms on connect.
 *
 * Frontend should emit:
 *   socket.emit('join', { role: 'vendor', id: 'VND-001' })
 *   socket.emit('join', { role: 'admin' })
 *   socket.emit('join', { role: 'citizen', aadhar: '123456789012' })
 *   socket.emit('join', { role: 'government' })
 */
io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Room-joining by role
  socket.on('join', ({ role, id, aadhar, vendorId }) => {
    switch (role) {
      case 'vendor':
        socket.join(`vendor:${vendorId || id}`);
        console.log(`[Socket] Vendor ${vendorId || id} joined`);
        break;
      case 'citizen':
        socket.join(`user:${aadhar || id}`);
        console.log(`[Socket] Citizen ${aadhar || id} joined`);
        break;
      case 'government':
        socket.join('government');
        console.log(`[Socket] Government agent joined`);
        break;
      case 'admin':
        socket.join('admin');
        console.log(`[Socket] Admin joined`);
        break;
      default:
        console.log(`[Socket] Unknown role: ${role}`);
    }
    socket.emit('joined', { room: role, socketId: socket.id });
  });

  socket.on('disconnect', (reason) => {
    console.log(`[Socket] Client disconnected: ${socket.id} (${reason})`);
  });

  socket.on('error', (err) => {
    console.error(`[Socket] Error on ${socket.id}:`, err.message);
  });
});

// ── MongoDB + Server Bootstrap ────────────────────────────────────────────────
const { MongoMemoryServer } = require('mongodb-memory-server');

async function startServer() {
  try {
    console.log('🔄 Starting built-in memory MongoDB server...');
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log('✅ MongoDB connected in Memory:', uri);

    // Call seed logic directly to ensure the DB has data
    try {
        console.log('🌱 Seeding initial data into memory DB...');
        const seedData = require('./utils/seedData');
        await seedData();
    } catch(e) {
        console.log('Seed step result: ', e.message);
    }

    httpServer.listen(PORT, () => {
      console.log('');
      console.log('╔════════════════════════════════════════════════╗');
      console.log('║      🌾  Annadarpan API Server  🌾             ║');
      console.log('╠════════════════════════════════════════════════╣');
      console.log(`║  HTTP   : http://localhost:${PORT}               ║`);
      console.log(`║  Socket : ws://localhost:${PORT}                 ║`);
      console.log(`║  Health : http://localhost:${PORT}/health         ║`);
      console.log(`║  ENV    : ${process.env.NODE_ENV || 'development'}                      ║`);
      console.log('╚════════════════════════════════════════════════╝');
      console.log('');
    });
  } catch (err) {
    console.error('❌ Failed to connect to MongoDB:', err.message);
    console.error('   Make sure MongoDB is running: mongod --dbpath <path>');
    process.exit(1);
  }
}

// ── Graceful Shutdown ─────────────────────────────────────────────────────────
async function shutdown(signal) {
  console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
  httpServer.close(async () => {
    await mongoose.disconnect();
    console.log('[Server] MongoDB disconnected. Goodbye! 👋');
    process.exit(0);
  });
  // Force exit after 10 seconds
  setTimeout(() => process.exit(1), 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught Exception:', err.message);
  process.exit(1);
});

startServer();

module.exports = { app, httpServer }; // For testing
