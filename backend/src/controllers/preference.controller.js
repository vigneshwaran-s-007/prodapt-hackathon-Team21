// src/controllers/preference.controller.js — onboarding preferences.

const { z } = require('zod');
const prefRepo = require('../repositories/preference.repo');
const { notFound } = require('../utils/errors');

const prefsSchema = z.object({
  genres: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  seat_position: z.enum(['front', 'middle', 'back']),
  seat_side: z.enum(['aisle', 'center']),
  budget_tier: z.enum(['regular', 'premium', 'recliner']),
});

// GET /api/me/preferences -> prefs | 404 (drives onboarding show/skip)
async function get(req, res) {
  const prefs = await prefRepo.findByUserId(req.user.id);
  if (!prefs) throw notFound('No preferences set');
  res.json(prefs);
}

// POST /api/me/preferences -> 201 (upsert)
async function upsert(req, res) {
  const prefs = await prefRepo.upsert(req.user.id, req.body);
  res.status(201).json(prefs);
}

module.exports = { get, upsert, prefsSchema };
