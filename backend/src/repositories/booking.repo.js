// src/repositories/booking.repo.js — bookings + booking_seats access.

const { run, exec } = require('./_db');

async function create({ user_id, show_id, total_amount, status = 'pending' }, conn) {
  const result = await exec(
    conn,
    'INSERT INTO bookings (user_id, show_id, status, total_amount) VALUES (?, ?, ?, ?)',
    [user_id, show_id, status, total_amount]
  );
  return result.insertId;
}

async function findById(id, conn) {
  const rows = await run(
    conn,
    'SELECT id, user_id, show_id, status, total_amount, created_at FROM bookings WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

async function setStatus(id, status, conn) {
  await exec(conn, 'UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
}

/**
 * Lock + read a booking row inside the confirm transaction. Serializes
 * concurrent confirms of the SAME booking so the second sees the first's
 * committed 'confirmed' status and takes the idempotent path.
 */
async function lockById(conn, id) {
  const rows = await run(
    conn,
    'SELECT id, user_id, show_id, status, total_amount FROM bookings WHERE id = ? FOR UPDATE',
    [id]
  );
  return rows[0] || null;
}

/** Seat ids already sold for a show (confirmed bookings). For availability. */
async function bookedSeatIds(showId, conn) {
  const rows = await run(conn, 'SELECT seat_id FROM booking_seats WHERE show_id = ?', [showId]);
  return rows.map((r) => r.seat_id);
}

/**
 * Lock + read the already-booked seats among a candidate set, inside the
 * confirm transaction. MUST use a transaction connection.
 */
async function lockBookedSeats(conn, showId, seatIds) {
  if (seatIds.length === 0) return [];
  const rows = await run(
    conn,
    'SELECT seat_id FROM booking_seats WHERE show_id = ? AND seat_id IN (?) FOR UPDATE',
    [showId, seatIds]
  );
  return rows.map((r) => r.seat_id);
}

/** Bulk-claim seats for a booking. UNIQUE(show_id, seat_id) is the final net. */
async function insertBookingSeats(conn, bookingId, showId, seatIds) {
  const values = seatIds.map((seatId) => [bookingId, seatId, showId]);
  await exec(conn, 'INSERT INTO booking_seats (booking_id, seat_id, show_id) VALUES ?', [values]);
}

/** Ticket for a confirmed booking — human-readable, no FK ids leaked. */
async function getTicket(bookingId, conn) {
  const rows = await run(
    conn,
    `SELECT b.id AS bookingId, b.status, b.total_amount,
            m.title AS movie, t.name AS theatre, s.start_time AS showtime
       FROM bookings b
       JOIN shows s    ON s.id = b.show_id
       JOIN movies m   ON m.id = s.movie_id
       JOIN theatres t ON t.id = s.theatre_id
      WHERE b.id = ?`,
    [bookingId]
  );
  const head = rows[0];
  if (!head) return null;
  const seats = await run(
    conn,
    'SELECT se.`row`, se.number, se.seat_type FROM booking_seats bs JOIN seats se ON se.id = bs.seat_id WHERE bs.booking_id = ? ORDER BY se.`row`, se.number',
    [bookingId]
  );
  return {
    bookingId: head.bookingId,
    movie: head.movie,
    theatre: head.theatre,
    showtime: head.showtime,
    seats,
    total_amount: head.total_amount,
    status: head.status,
  };
}

/** Booking history for a user: [{ id, movie, showtime, seats[], status }]. */
async function historyByUser(userId, conn) {
  const bookings = await run(
    conn,
    `SELECT b.id, b.status, s.start_time AS showtime, m.title AS movie
       FROM bookings b
       JOIN shows s  ON s.id = b.show_id
       JOIN movies m ON m.id = s.movie_id
      WHERE b.user_id = ?
      ORDER BY b.created_at DESC`,
    [userId]
  );
  if (bookings.length === 0) return [];

  const ids = bookings.map((b) => b.id);
  const seatRows = await run(
    conn,
    'SELECT bs.booking_id, se.`row`, se.number, se.seat_type FROM booking_seats bs JOIN seats se ON se.id = bs.seat_id WHERE bs.booking_id IN (?) ORDER BY se.`row`, se.number',
    [ids]
  );
  const seatsByBooking = new Map();
  for (const s of seatRows) {
    if (!seatsByBooking.has(s.booking_id)) seatsByBooking.set(s.booking_id, []);
    seatsByBooking.get(s.booking_id).push({ row: s.row, number: s.number, seat_type: s.seat_type });
  }
  return bookings.map((b) => ({
    id: b.id,
    movie: b.movie,
    showtime: b.showtime,
    seats: seatsByBooking.get(b.id) || [],
    status: b.status,
  }));
}

module.exports = {
  create, findById, setStatus, lockById, bookedSeatIds,
  lockBookedSeats, insertBookingSeats, getTicket, historyByUser,
};
