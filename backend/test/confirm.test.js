// test/confirm.test.js — the booking-confirm critical section (Defense layer 2).
// Requires: docker compose up -d  +  npm run migrate  (real MySQL + Redis).

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');

const { bookingService } = require('../src/container');
const bookingRepo = require('../src/repositories/booking.repo');
const paymentRepo = require('../src/repositories/payment.repo');
const h = require('./helpers/db');

const SHOW = h.TEST_SHOW;
const SEAT = h.FREE_SEAT;

let userId;

// Build a pending booking + pending payment + Redis "pending seats" marker,
// exactly as createBooking would, but without the hold precondition — so we can
// pit two bookings for the SAME seat against each other at confirm time.
async function makePendingBooking(providerRef) {
  const price = await h.seatPrice(SHOW, SEAT);
  const bookingId = await bookingRepo.create({ user_id: userId, show_id: SHOW, total_amount: price });
  await h.redis.set(`booking:pending:${bookingId}`, JSON.stringify([SEAT]), 'EX', 900);
  await paymentRepo.create({
    booking_id: bookingId, provider: 'mock', provider_ref: providerRef, amount: price, status: 'pending',
  });
  return bookingId;
}

async function bookedCount() {
  const [rows] = await h.pool.query(
    'SELECT COUNT(*) AS c FROM booking_seats WHERE show_id = ? AND seat_id = ?', [SHOW, SEAT]
  );
  return rows[0].c;
}

before(async () => {
  userId = await h.getTestUserId();
});
beforeEach(async () => {
  await h.cleanupBookings(userId);      // cascades booking_seats + payments
  await h.cleanupRedis(SHOW, [SEAT]);
});
after(async () => {
  await h.cleanupBookings(userId);
  await h.cleanupRedis(SHOW, [SEAT]);
  await h.teardown();
});

test('two concurrent confirms for the same seat -> exactly one succeeds', async () => {
  const bookingA = await makePendingBooking('test_ref_A');
  const bookingB = await makePendingBooking('test_ref_B');

  const [rA, rB] = await Promise.allSettled([
    bookingService.confirm(userId, bookingA, 'test_ref_A'),
    bookingService.confirm(userId, bookingB, 'test_ref_B'),
  ]);

  const fulfilled = [rA, rB].filter((r) => r.status === 'fulfilled');
  const rejected = [rA, rB].filter((r) => r.status === 'rejected');

  assert.strictEqual(fulfilled.length, 1, 'exactly one confirm succeeds');
  assert.strictEqual(rejected.length, 1, 'the other loses the race');
  assert.strictEqual(fulfilled[0].value.status, 'confirmed');
  assert.strictEqual(rejected[0].reason.status, 409);
  assert.strictEqual(rejected[0].reason.code, 'SEATS_TAKEN');

  // The seat is claimed exactly once in MySQL — the ultimate guarantee.
  assert.strictEqual(await bookedCount(), 1, 'seat booked exactly once');
});

test('confirm is idempotent on provider_ref (sequential)', async () => {
  const bookingId = await makePendingBooking('test_ref_idem');

  const first = await bookingService.confirm(userId, bookingId, 'test_ref_idem');
  const second = await bookingService.confirm(userId, bookingId, 'test_ref_idem');

  assert.strictEqual(first.status, 'confirmed');
  assert.strictEqual(second.status, 'confirmed');
  assert.strictEqual(second.ticket.bookingId, first.ticket.bookingId);

  assert.strictEqual(await bookedCount(), 1, 'no duplicate seat rows');

  const payment = await paymentRepo.findByProviderRef('test_ref_idem');
  assert.strictEqual(payment.status, 'succeeded', 'single payment marked succeeded');

  const booking = await bookingRepo.findById(bookingId);
  assert.strictEqual(booking.status, 'confirmed');
});

test('confirm is idempotent under concurrent duplicate calls', async () => {
  const bookingId = await makePendingBooking('test_ref_dup');

  const [r1, r2] = await Promise.allSettled([
    bookingService.confirm(userId, bookingId, 'test_ref_dup'),
    bookingService.confirm(userId, bookingId, 'test_ref_dup'),
  ]);

  assert.strictEqual(r1.status, 'fulfilled');
  assert.strictEqual(r2.status, 'fulfilled');
  assert.strictEqual(r1.value.status, 'confirmed');
  assert.strictEqual(r2.value.status, 'confirmed');
  assert.strictEqual(await bookedCount(), 1, 'seat still booked exactly once');
});
