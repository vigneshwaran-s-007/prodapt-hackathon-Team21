// src/services/seat.service.js — live seat availability.
//
// Availability is COMPUTED at read time, never cached: a seat is
//   booked  if it appears in booking_seats (MySQL = truth), else
//   held    if a Redis hold key exists, else
//   free.
// Precedence: booked > held > free.

const seatRepo = require('../repositories/seat.repo');
const bookingRepo = require('../repositories/booking.repo');
const showRepo = require('../repositories/show.repo');
const seatHold = require('./seatHold.service');
const { notFound } = require('../utils/errors');

/**
 * Seat map for a show: [{ id, row, number, seat_type, price, status }].
 */
async function getSeatMap(showId) {
  const show = await showRepo.findById(showId);
  if (!show) throw notFound('Show not found');

  const seats = await seatRepo.findByShow(showId);
  const seatIds = seats.map((s) => s.id);

  const bookedIds = new Set(await bookingRepo.bookedSeatIds(showId));
  const heldIds = await seatHold.heldSeatIdSet(showId, seatIds);

  return seats.map((s) => ({
    id: s.id,
    row: s.row,
    number: s.number,
    seat_type: s.seat_type,
    price: s.price,
    status: bookedIds.has(s.id) ? 'booked' : heldIds.has(s.id) ? 'held' : 'free',
  }));
}

module.exports = { getSeatMap };
