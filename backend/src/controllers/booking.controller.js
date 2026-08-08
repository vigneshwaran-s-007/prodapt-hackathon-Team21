// src/controllers/booking.controller.js — booking lifecycle endpoints.

const { z } = require('zod');
const { bookingService } = require('../container');

const createSchema = z.object({
  showId: z.coerce.number().int().positive(),
  seatIds: z.array(z.coerce.number().int().positive()).min(1),
});

const confirmSchema = z.object({
  bookingId: z.coerce.number().int().positive(),
  provider_ref: z.string().min(1),
});

// POST /api/bookings -> { bookingId, amount, clientSecret }
async function create(req, res) {
  const { showId, seatIds } = req.body;
  const result = await bookingService.createBooking(req.user.id, showId, seatIds);
  res.status(201).json(result);
}

// POST /api/payments/confirm -> { status:'confirmed', ticket } (idempotent)
async function confirm(req, res) {
  const { bookingId, provider_ref } = req.body;
  const result = await bookingService.confirm(req.user.id, bookingId, provider_ref);
  res.json(result);
}

// GET /api/bookings -> [{ id, movie, showtime, seats[], status }]
async function history(req, res) {
  const bookings = await bookingService.history(req.user.id);
  res.json(bookings);
}

module.exports = { create, confirm, history, createSchema, confirmSchema };
