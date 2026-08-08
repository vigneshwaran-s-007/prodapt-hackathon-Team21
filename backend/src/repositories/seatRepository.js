// server/src/repositories/seatRepository.js — seat database access layer
const { query } = require('../../db/pool');

/**
 * Fetch all seats for a given show.
 * @param {number} showId
 * @returns {Promise<Array>}
 */
async function getSeatsByShowId(showId) {
  return query(
    "SELECT id, `row`, number, seat_type, price FROM seats WHERE show_id = ?",
    [showId]
  );
}

/**
 * Fetch already booked seat IDs for a given show.
 * @param {number} showId
 * @returns {Promise<Array<number>>}
 */
async function getBookedSeatIds(showId) {
  const rows = await query(
    "SELECT seat_id FROM booking_seats WHERE show_id = ?",
    [showId]
  );
  return rows.map(r => Number(r.seat_id));
}

module.exports = {
  getSeatsByShowId,
  getBookedSeatIds
};
