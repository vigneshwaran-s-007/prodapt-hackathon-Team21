// server/src/routes/aiRoutes.js — AI & Recommendations endpoints routing
const express = require('express');
const router = express.Router();
const { authenticateJWT, optionalAuthenticateJWT } = require('../middleware/auth');
const { handleAIIntent } = require('../controllers/aiController');
const { handleGetRecommendations } = require('../controllers/recommendationController');

// All endpoints are prefixed under /api (mounted in app.js)

// POST /api/ai/intent
// Supports optional authentication so both logged-in and guest users can interact with the assistant
router.post('/ai/intent', optionalAuthenticateJWT, handleAIIntent);

// GET /api/recommendations
// Requires active JWT authentication to pull customized recommendations
router.get('/recommendations', authenticateJWT, handleGetRecommendations);

module.exports = router;
