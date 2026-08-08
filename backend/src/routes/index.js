// src/routes/index.js — mounts all API routers under /api.

const express = require('express');
const authRoutes = require('./auth.routes');
const meRoutes = require('./me.routes');
const movieRoutes = require('./movie.routes');
const showRoutes = require('./show.routes');
const holdRoutes = require('./hold.routes');
const bookingRoutes = require('./booking.routes');
const requireAuth = require('../middleware/auth');
const { getNearby } = require('../controllers/theatre.controller');
const { handleAIIntent } = require('../controllers/ai.controller');
const { handleGetRecommendations } = require('../controllers/recommendation.controller');

const router = express.Router();

router.get('/health', (_req, res) => res.json({ ok: true }));

router.use('/auth', authRoutes);
router.use('/me', meRoutes);
router.use('/movies', movieRoutes);
router.use('/shows', showRoutes);
router.use('/holds', holdRoutes);
router.use('/', bookingRoutes); // /bookings and /payments/confirm

// Person 4: theatre-nearby (Haversine)
router.get('/theatres/nearby', getNearby);

// AI assistant + recommendations
router.post('/ai/intent', requireAuth.optionalAuthenticateJWT, handleAIIntent);
router.get('/recommendations', requireAuth.authenticateJWT, handleGetRecommendations);

module.exports = router;
