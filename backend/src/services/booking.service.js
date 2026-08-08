// src/services/booking.service.js — booking lifecycle + the confirm critical section.
//
// The frozen POST /payments/confirm body is only { bookingId, provider_ref } — it
// does NOT resend the seats. So at booking-creation we park the chosen seat ids in
// Redis under `booking:pending:{bookingId}` (TTL 15m) and read them back at confirm.
// MySQL booking_seats therefore holds CONFIRMED seats only, which keeps the seat-map
// "booked" definition (row present in booking_seats) correct.

const { getConnection } = require('../../db/pool');
const redis = require('../../db/redis');
const seatRepo = require('../repositories/seat.repo');
const bookingRepo = require('../repositories/booking.repo');
const paymentRepo = require('../repositories/payment.repo');
const seatHold = require('./seatHold.service');
const { badRequest, notFound, forbidden, conflict } = require('../utils/errors');

const PENDING_TTL = 900; // seconds
const pendingKey = (bookingId) => `booking:pending:${bookingId}`;

class BookingService {
  /** @param {{createIntent:Function, name?:string}} paymentProvider injected adapter */
  constructor(paymentProvider) {
    this.payment = paymentProvider;
  }

  /**
   * POST /api/bookings — create a pending booking + payment intent.
   * Requires the caller to currently hold all the seats.
   * Returns { bookingId, amount, clientSecret }.
   */
  async createBooking(userId, showId, seatIds) {
    // Precondition: the seats must be held by THIS user (from POST /holds).
    const owns = await seatHold.ownsAll(showId, seatIds, userId);
    if (!owns) {
      throw conflict('HOLD_REQUIRED', 'Seats must be held by you before booking');
    }

    // Validate the seats belong to this show and price them from MySQL.
    const seats = await seatRepo.findByIdsForShow(showId, seatIds);
    if (seats.length !== seatIds.length) {
      throw badRequest('Some seats do not belong to this show');
    }
    const amount = seats.reduce((sum, s) => sum + Number(s.price), 0).toFixed(2);

    // Pending booking, then payment intent via the injected provider.
    const bookingId = await bookingRepo.create({ user_id: userId, show_id: showId, total_amount: amount });
    await redis.set(pendingKey(bookingId), JSON.stringify(seatIds), 'EX', PENDING_TTL);

    const { clientSecret, providerRef } = await this.payment.createIntent(amount, bookingId);
    await paymentRepo.create({
      booking_id: bookingId,
      provider: this.payment.name || 'mock',
      provider_ref: providerRef,
      amount,
      status: 'pending',
    });

    return { bookingId, amount, clientSecret };
  }

  /**
   * POST /api/payments/confirm — THE critical section. Idempotent on provider_ref.
   * One MySQL transaction: lock booking + seats, verify still free, claim seats,
   * confirm booking, mark payment succeeded, commit, then clear Redis holds.
   * Returns { status:'confirmed', ticket }.
   */
  async confirm(userId, bookingId, providerRef) {
    // Fast idempotency: this payment already succeeded -> return the same result.
    const payment = await paymentRepo.findByProviderRef(providerRef);
    if (payment && payment.status === 'succeeded') {
      const ticket = await bookingRepo.getTicket(payment.booking_id);
      return { status: 'confirmed', ticket };
    }

    const booking = await bookingRepo.findById(bookingId);
    if (!booking) throw notFound('Booking not found');
    if (booking.user_id !== userId) throw forbidden('Not your booking');
    if (!payment || payment.booking_id !== bookingId) {
      throw badRequest('provider_ref does not match this booking');
    }

    const raw = await redis.get(pendingKey(bookingId));
    if (!raw) throw conflict('BOOKING_EXPIRED', 'Booking session expired; please start over');
    const seatIds = JSON.parse(raw);
    const showId = booking.show_id;

    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      // Serialize concurrent confirms of the SAME booking -> idempotent path.
      const locked = await bookingRepo.lockById(conn, bookingId);
      if (locked && locked.status === 'confirmed') {
        await conn.commit();
        const ticket = await bookingRepo.getTicket(bookingId);
        return { status: 'confirmed', ticket };
      }

      // Lock the seat rows, then check whether any are already sold.
      await seatRepo.lockSeatsForUpdate(conn, showId, seatIds);
      const already = await bookingRepo.lockBookedSeats(conn, showId, seatIds);
      if (already.length > 0) {
        await conn.rollback();
        await this._fail(bookingId, providerRef);
        throw conflict('SEATS_TAKEN', 'One or more seats are no longer available', {
          takenSeatIds: already,
        });
      }

      // Claim seats (UNIQUE(show_id, seat_id) is the final net), confirm, pay.
      await bookingRepo.insertBookingSeats(conn, bookingId, showId, seatIds);
      await bookingRepo.setStatus(bookingId, 'confirmed', conn);
      await paymentRepo.markStatusByRef(providerRef, 'succeeded', conn);

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      // Lost the race at the very last moment (UNIQUE violation) -> mark failed.
      if (err && err.code === 'ER_DUP_ENTRY') {
        await this._fail(bookingId, providerRef);
        throw conflict('SEATS_TAKEN', 'One or more seats are no longer available');
      }
      throw err;
    } finally {
      conn.release();
    }

    // Post-commit cleanup: holds are now redundant, and the pending marker is spent.
    await seatHold.clear(showId, seatIds);
    await redis.del(pendingKey(bookingId));

    const ticket = await bookingRepo.getTicket(bookingId);
    return { status: 'confirmed', ticket };
  }

  /** Mark a booking + its payment failed (best-effort, outside the txn). */
  async _fail(bookingId, providerRef) {
    try {
      await bookingRepo.setStatus(bookingId, 'failed');
      await paymentRepo.markStatusByRef(providerRef, 'failed');
    } catch (e) {
      console.error('[booking] failed to mark booking/payment failed:', e.message);
    }
  }

  /** GET /api/bookings — history for the user. */
  async history(userId) {
    return bookingRepo.historyByUser(userId);
  }
}

module.exports = { BookingService };
