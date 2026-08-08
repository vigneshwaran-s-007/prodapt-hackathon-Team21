// test/helpers/db.js — shared test setup against the REAL Docker MySQL/Redis.
//
// Isolation strategy: all test bookings belong to a dedicated test user. Deleting
// that user's bookings cascades (FK ON DELETE CASCADE) to booking_seats + payments,
// so each run starts clean without touching seed demo data.

const { pool } = require('../../db/pool');
const redis = require('../../db/redis');
const userRepo = require('../../src/repositories/user.repo');
const seatRepo = require('../../src/repositories/seat.repo');
const seatHold = require('../../src/services/seatHold.service');

// A known now_showing seed show; seat id 6 (A6) and 7 (A7) are free in the seed
// (pre-booked seats are ids 1-5, 33-37, 71-75).
const TEST_SHOW = 1;
const FREE_SEAT = 6;
const FREE_SEAT_2 = 7;

async function getTestUserId() {
  const { user } = await userRepo.findOrCreateByGoogle({
    google_id: 'test-runner',
    email: 'test-runner@example.com',
    name: 'Test Runner',
  });
  return user.id;
}

/** Remove all bookings for the test user (cascades to booking_seats + payments). */
async function cleanupBookings(userId) {
  await pool.query('DELETE FROM bookings WHERE user_id = ?', [userId]);
}

/** Clear any Redis holds + pending markers we might have left behind. */
async function cleanupRedis(showId, seatIds) {
  await seatHold.clear(showId, seatIds);
  const keys = await redis.keys('booking:pending:*');
  if (keys.length) await redis.del(...keys);
}

async function seatPrice(showId, seatId) {
  const [seat] = await seatRepo.findByIdsForShow(showId, [seatId]);
  return seat ? seat.price : '0.00';
}

/** Run `fn(i)` n times concurrently, return settled results. */
function concurrent(fn, n) {
  return Promise.allSettled(Array.from({ length: n }, (_, i) => fn(i)));
}

/** Close shared clients so the test process can exit. */
async function teardown() {
  await redis.quit();
  await pool.end();
}

module.exports = {
  pool, redis, TEST_SHOW, FREE_SEAT, FREE_SEAT_2,
  getTestUserId, cleanupBookings, cleanupRedis, seatPrice, concurrent, teardown,
};
