// src/routes/me.routes.js — /api/me/* (all require auth)

const express = require('express');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const ctrl = require('../controllers/preference.controller');

const router = express.Router();

router.get('/preferences', requireAuth, asyncHandler(ctrl.get));
router.post('/preferences', requireAuth, validate({ body: ctrl.prefsSchema }), asyncHandler(ctrl.upsert));

module.exports = router;
