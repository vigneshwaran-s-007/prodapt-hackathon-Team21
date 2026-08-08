const { query } = require('../../db/pool');

async function getSeatsByShowId(showId) {
  return query('SELECT id, `row`, number, seat_type, price FROM seats WHERE show_id = ?', [showId]);
}

async function getBookedSeatIds(showId) {
  const rows = await query('SELECT seat_id FROM booking_seats WHERE show_id = ?', [showId]);
  return rows.map((r) => Number(r.seat_id));
}

module.exports = { getSeatsByShowId, getBookedSeatIds };
