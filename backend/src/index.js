const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const config = require('./config');
const { connectDB } = require('./config/database');
const { setupSocket } = require('./socket');

// Import routes
const authRoutes = require('./routes/auth');
const lotRoutes = require('./routes/lots');
const categoryRoutes = require('./routes/categories');
const notificationRoutes = require('./routes/notifications');
const invoiceRoutes = require('./routes/invoices');
const watchlistRoutes = require('./routes/watchlist');
const adminRoutes = require('./routes/admin');

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: config.corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 30000,
  pingInterval: 10000,
});

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 100,
  message: { error: 'Terlalu banyak request. Coba lagi dalam 1 menit.' },
});

const bidLimiter = rateLimit({
  windowMs: 1 * 1000,
  max: 5,
  message: { error: 'Terlalu cepat! Tunggu sebelum menawar lagi.' },
});

app.use('/api/', apiLimiter);
app.use('/api/bid', bidLimiter);

// Static files for uploads
const uploadDir = path.resolve(config.uploadDir);
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

// Serve frontend in production
if (config.nodeEnv === 'production') {
  const frontendPath = path.join(__dirname, '../../frontend/dist');
  if (fs.existsSync(frontendPath)) {
    app.use(express.static(frontendPath));
  }
}

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/lots', lotRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() });
});

// Catch-all for SPA routing in production
if (config.nodeEnv === 'production') {
  app.get('*', (req, res) => {
    const indexPath = path.join(__dirname, '../../frontend/dist/index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).json({ error: 'Not found' });
    }
  });
}

// Error handling
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Ukuran file terlalu besar (maks 5MB)' });
  }
  res.status(500).json({ error: 'Terjadi kesalahan server internal' });
});

// Setup WebSocket
setupSocket(io);

// Start server
async function start() {
  await connectDB();
  server.listen(config.port, '0.0.0.0', () => {
    console.log(`
╔══════════════════════════════════════════╗
║        🏷️  LelangKu Server Running       ║
║──────────────────────────────────────────║
║  HTTP:     http://0.0.0.0:${config.port}          ║
║  WebSocket: ws://0.0.0.0:${config.port}            ║
║  Mode:     ${config.nodeEnv.padEnd(28)}║
╚══════════════════════════════════════════╝
    `);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

module.exports = { app, server, io };