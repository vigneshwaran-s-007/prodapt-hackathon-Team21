// src/repositories/movie.repo.js — movies table access.
// (Person 3/others own the /movies endpoints; these are here because the
// booking/seat flows and ticket details need movie lookups.)

const { run } = require('./_db');

async function findById(id, conn) {
  const rows = await run(
    conn,
    `SELECT id, title, synopsis, genre, language, runtime, rating, poster_url, status
       FROM movies WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

async function listByStatus(status, conn) {
  return run(
    conn,
    `SELECT id, title, genre, language, poster_url, rating
       FROM movies WHERE status = ? ORDER BY rating DESC`,
    [status]
  );
}

module.exports = { findById, listByStatus };
