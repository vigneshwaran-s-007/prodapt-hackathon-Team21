// src/routes/show.routes.js — /api/shows/*
// Seat availability is public (browsing); no auth required to view a seat map.

const express = require('express');
const validate = require('../middleware/validate');
const asyncHandler = require('../middleware/asyncHandler');
const ctrl = require('../controllers/seat.controller');

const router = express.Router();

router.get('/:id', validate({ params: ctrl.showParams }), asyncHandler(ctrl.getShow));
router.get('/:id/seats', validate({ params: ctrl.showParams }), asyncHandler(ctrl.getSeats));

module.exports = router;
