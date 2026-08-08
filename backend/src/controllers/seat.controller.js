// src/controllers/seat.controller.js — seat availability.

const { z } = require('zod');
const seatService = require('../services/seat.service');

const showParams = z.object({ id: z.coerce.number().int().positive() });

// GET /api/shows/:id/seats -> [{ id, row, number, seat_type, price, status }]
async function getSeats(req, res) {
  const seats = await seatService.getSeatMap(req.params.id);
  res.json(seats);
}

module.exports = { getSeats, showParams };
