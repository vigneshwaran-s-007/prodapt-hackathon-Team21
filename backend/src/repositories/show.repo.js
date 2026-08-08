// src/repositories/show.repo.js — shows table access.

const { run } = require('./_db');

async function findById(id, conn) {
  const rows = await run(
    conn,
    'SELECT id, movie_id, theatre_id, screen, start_time, base_price FROM shows WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

/**
 * Show plus its human-readable context (movie title, theatre name), for
 * building tickets/history without leaking FK ids. JOIN-and-alias discipline.
 */
async function findWithContext(id, conn) {
  const rows = await run(
    conn,
    `SELECT s.id, s.screen, s.start_time, s.base_price,
            m.title  AS movie,
            t.name   AS theatre
       FROM shows s
       JOIN movies m   ON m.id = s.movie_id
       JOIN theatres t ON t.id = s.theatre_id
      WHERE s.id = ?`,
    [id]
  );
  return rows[0] || null;
}

module.exports = { findById, findWithContext };
