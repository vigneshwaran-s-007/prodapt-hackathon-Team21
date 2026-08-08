// src/controllers/hold.controller.js — seat holds.

const { z } = require('zod');
const seatHold = require('../services/seatHold.service');

const holdSchema = z.object({
  showId: z.coerce.number().int().positive(),
  seatIds: z.array(z.coerce.number().int().positive()).min(1),
});

// POST /api/holds -> { holdId, expiresAt } | 409 { takenSeatIds }
async function create(req, res) {
  const { showId, seatIds } = req.body;
  const result = await seatHold.hold(showId, seatIds, req.user.id);
  res.status(201).json(result);
}

// DELETE /api/holds -> 204 (only releases the caller's own holds)
async function remove(req, res) {
  const { showId, seatIds } = req.body;
  await seatHold.release(showId, seatIds, req.user.id);
  res.status(204).end();
}

module.exports = { create, remove, holdSchema };
