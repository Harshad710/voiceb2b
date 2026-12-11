const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

// Load environment variables from .env file
dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

// ── Startup environment validation (production only) ──────────────────────────
if (isProd) {
  const missingOrInvalid = [];
  if (!process.env.MONGODB_URI || !process.env.MONGODB_URI.trim()) {
    missingOrInvalid.push('MONGODB_URI');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    missingOrInvalid.push('JWT_SECRET (must be at least 32 characters)');
  }
  if (!process.env.CORS_ORIGIN || !process.env.CORS_ORIGIN.trim()) {
    missingOrInvalid.push('CORS_ORIGIN');
  }
  if (missingOrInvalid.length > 0) {
    console.error(
      `Invalid or missing required environment variable(s): ${missingOrInvalid.join(', ')}`
    );
    process.exit(1);
  }
  if (!process.env.GROQ_API_KEY || !process.env.GROQ_API_KEY.trim()) {
    console.warn('Warning: GROQ_API_KEY is missing — voice search will be unavailable.');
  }
}

// Connect to MongoDB
connectDB();

const app = express();

if (isProd) {
  app.set('trust proxy', 1);
}

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// ── CORS allowlist ────────────────────────────────────────────────────────────
const allowedOrigins = new Set(
  (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);
if (!isProd) {
  allowedOrigins.add('http://localhost:3000');
  allowedOrigins.add('http://127.0.0.1:3000');
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: false,
  })
);

// ── Body Parsers ──────────────────────────────────────────────────────────────
app.use(express.json());           // Parse incoming JSON request bodies
app.use(express.urlencoded({ extended: false })); // Parse URL-encoded bodies

// ── General API rate limiter (excludes /api/voice and /api/health) ────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/voice') || req.path === '/health',
  message: { success: false, message: 'Too many requests. Please try again later.' },
});
app.use('/api', apiLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/authRoutes'));   // Public: register & login
app.use('/api/users',    require('./routes/userRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders',   require('./routes/orderRoutes'));
app.use('/api/voice',    require('./routes/voiceRoutes'));
app.use('/api/admin',    require('./routes/adminRoutes'));

// Health check — useful for deployment and load-balancer probes
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, uptime: process.uptime() });
});

// 404 handler — catches any unmatched routes
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
});

// ── Global Error Handler ──────────────────────────────────────────────────────
// Must be mounted LAST — after all routes and other middleware
app.use(errorHandler);

// ── Start Server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
