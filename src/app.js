require('dotenv').config();
require('express-async-errors'); // patches Express to forward async errors to error handler
const express = require('express');
const cors = require('cors');

const { jwtAuthFilter } = require('./security/jwtMiddleware');
const rateLimiter = require('./security/rateLimiter');
const globalExceptionHandler = require('./exception/globalExceptionHandler');

// Route imports
const authController = require('./auth/authController');
const userController = require('./user/userController');
const profileController = require('./user/profileController');
const paperOrderController = require('./paper/controllers/paperOrderController');
const paperPortfolioController = require('./paper/controllers/paperPortfolioController');
const paperHistoryController = require('./paper/controllers/paperHistoryController');
const paperExtrasController = require('./paper/controllers/paperExtrasController');
const leaderboardController = require('./paper/controllers/leaderboardController');
const adminPaperController = require('./paper/controllers/adminPaperController');
const symbolController = require('./upstox/controllers/symbolController');
const marketController = require('./upstox/controllers/marketController');
const adminUpstoxController = require('./upstox/controllers/adminUpstoxController');
const ipoController = require('./ipo/controllers/ipoController');
const registrarController = require('./ipo/controllers/registrarController');
const adminIpoController = require('./ipo/controllers/adminIpoController');
const subscriptionController = require('./subscription/subscriptionController');
const adminSubscriptionController = require('./subscription/adminSubscriptionController');
const adminAnalyticsController = require('./analytics/adminAnalyticsController');

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:5173',
  'https://livegmp.com',
  'https://www.livegmp.com',
];

const app = express();

// CORS — mirrors SecurityConfig.corsConfigurationSource()
app.use(cors({
  origin: (origin, callback) => {
    // Allow any netlify app for testing, plus fixed domains
    if (!origin || ALLOWED_ORIGINS.includes(origin) || origin.endsWith('.netlify.app')) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
  exposedHeaders: ['Authorization'],
  credentials: true,
}));

app.use(express.json());

// ... (JWT & Rate Limiter)
app.use(jwtAuthFilter);
app.use(rateLimiter);

// Health check — public
app.get('/diagnostics/health', (req, res) => res.json({ status: 'UP' }));
app.get('/api/diagnostics/health', (req, res) => res.json({ status: 'UP' }));

// Mount all routes under /api
const api = express.Router();

// Auth
api.use('/auth', authController);

// User
api.use('/user', profileController);
api.use('/admin/users', userController);

// Paper Trading
api.use('/paper/orders', paperOrderController);
api.use('/paper/portfolio', paperPortfolioController);
api.use('/paper/history', paperHistoryController);
api.use('/paper/leaderboard', leaderboardController);
api.use('/paper', paperExtrasController);

// Admin Paper Trading
api.use('/admin/paper-trading', adminPaperController);

// Upstox / Market Data
api.use('/symbol', symbolController);
api.use('/symbols', symbolController);
api.use('/market', marketController);
api.use('/admin/upstox', adminUpstoxController);

// IPO
api.use('/ipos', ipoController);
api.use('/registrars', registrarController);
api.use('/admin/ipos', adminIpoController);

// Subscriptions
api.use('/subscriptions', subscriptionController);
api.use('/admin/subscriptions', adminSubscriptionController);

// Admin Analytics
api.use('/admin/analytics', adminAnalyticsController);

// Vercel Cron
const cronController = require('./cron/cronController');
api.use('/cron', cronController);

app.use('/api', api);

// Global error handler
app.use(globalExceptionHandler);

module.exports = app;
