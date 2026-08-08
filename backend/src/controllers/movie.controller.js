// src/controllers/movie.controller.js — movie showcase + detail (public reads).

const { z } = require('zod');
const movieRepo = require('../repositories/movie.repo');
const showRepo = require('../repositories/show.repo');
const { notFound } = require('../utils/errors');

const listQuery = z.object({
  status: z.enum(['now_showing', 'coming_soon']).default('now_showing'),
});
const idParams = z.object({ id: z.coerce.number().int().positive() });

// GET /api/movies?status=now_showing
// -> [{ id, title, genre, language, poster_url, rating }]
async function list(req, res) {
  const movies = await movieRepo.listByStatus(req.query.status);
  res.json(movies);
}

// GET /api/movies/:id
// -> { ...movie, shows:[{ id, theatre, start_time, base_price }] }
async function detail(req, res) {
  const movie = await movieRepo.findById(req.params.id);
  if (!movie) throw notFound('Movie not found');
  const shows = await showRepo.listByMovie(req.params.id);
  res.json({ ...movie, shows });
}

module.exports = { list, detail, listQuery, idParams };
