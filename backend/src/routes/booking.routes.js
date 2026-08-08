// src/routes/booking.routes.js — /api/bookings and /api/payments/confirm (auth).

const express = require('express');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const ctrl = require('../controllers/booking.controller');

const router = express.Router();

router.post('/bookings', requireAuth, validate({ body: ctrl.createSchema }), asyncHandler(ctrl.create));
router.get('/bookings', requireAuth, asyncHandler(ctrl.history));
router.post('/payments/confirm', requireAuth, validate({ body: ctrl.confirmSchema }), asyncHandler(ctrl.confirm));

module.exports = router;
