const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const { register, login, updateProfile } = require('../controllers/authController');
const protect = require('../middleware/authMiddleware');

const rawMax = Number.parseInt(process.env.AUTH_RATE_MAX, 10);
const authMax = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 20;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: authMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

// POST /api/auth/register  — create a new RETAILER account
router.post('/register', authLimiter, register);

// POST /api/auth/login     — authenticate and receive a JWT
router.post('/login', authLimiter, login);

// PATCH /api/auth/profile  — update authenticated user's name/address
router.patch('/profile', protect, updateProfile);

module.exports = router;
