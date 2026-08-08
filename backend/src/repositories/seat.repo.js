// src/repositories/seat.repo.js — seats table access.
// `row` is a reserved word — always backtick-quoted.

const { run } = require('./_db');

/** All seats for a show, ordered for a stable seat-map render. */
async function findByShow(showId, conn) {
  return run(
    conn,
    'SELECT id, show_id, `row`, number, seat_type, price FROM seats WHERE show_id = ? ORDER BY `row`, number',
    [showId]
  );
}

/**
 * The seat rows for a given set of ids, restricted to one show. Used to
 * validate the requested seats really belong to the show and to price them.
 */
async function findByIdsForShow(showId, seatIds, conn) {
  if (seatIds.length === 0) return [];
  return run(
    conn,
    'SELECT id, `row`, number, seat_type, price FROM seats WHERE show_id = ? AND id IN (?)',
    [showId, seatIds]
  );
}

/**
 * Pessimistically lock the seat rows for the confirm transaction. MUST be
 * called with a transaction connection. Serializes concurrent confirms that
 * touch the same seats.
 */
async function lockSeatsForUpdate(conn, showId, seatIds) {
  if (seatIds.length === 0) return [];
  return run(
    conn,
    'SELECT id FROM seats WHERE show_id = ? AND id IN (?) FOR UPDATE',
    [showId, seatIds]
  );
}

module.exports = { findByShow, findByIdsForShow, lockSeatsForUpdate };
