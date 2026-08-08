// src/controllers/seat.controller.js — seat availability.

const { z } = require('zod');
const seatService = require('../services/seat.service');
const showRepo = require('../repositories/show.repo');
const { notFound } = require('../utils/errors');

const showParams = z.object({ id: z.coerce.number().int().positive() });

// GET /api/shows/:id -> { id, screen, start_time, base_price, movie, theatre }
async function getShow(req, res) {
  const show = await showRepo.findWithContext(req.params.id);
  if (!show) throw notFound('Show not found');
  res.json(show);
}

// GET /api/shows/:id/seats -> [{ id, row, number, seat_type, price, status }]
async function getSeats(req, res) {
  const seats = await seatService.getSeatMap(req.params.id);
  res.json(seats);
}

module.exports = { getShow, getSeats, showParams };
