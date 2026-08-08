// test/seatHold.test.js — the Redis hold race (Defense layer 1).
// Requires: docker compose up -d  +  npm run migrate  (real Redis).

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');

const seatHold = require('../src/services/seatHold.service');
const h = require('./helpers/db');

const SHOW = h.TEST_SHOW;
const SEAT = h.FREE_SEAT;
const SEAT2 = h.FREE_SEAT_2;

before(async () => {
  await h.cleanupRedis(SHOW, [SEAT, SEAT2]);
});
beforeEach(async () => {
  await h.cleanupRedis(SHOW, [SEAT, SEAT2]);
});
after(async () => {
  await h.cleanupRedis(SHOW, [SEAT, SEAT2]);
  await h.teardown();
});

test('20 concurrent holds on the same seat -> exactly one wins', async () => {
  const N = 20;
  const results = await h.concurrent((i) => seatHold.hold(SHOW, [SEAT], i + 1), N);

  const wins = results.filter((r) => r.status === 'fulfilled');
  const losses = results.filter((r) => r.status === 'rejected');

  assert.strictEqual(wins.length, 1, 'exactly one hold should succeed');
  assert.strictEqual(losses.length, N - 1, 'everyone else should get 409');

  assert.ok(wins[0].value.holdId, 'winner gets a holdId');
  assert.ok(wins[0].value.expiresAt, 'winner gets an expiresAt');

  for (const l of losses) {
    assert.strictEqual(l.reason.status, 409);
    assert.strictEqual(l.reason.code, 'SEATS_HELD');
    assert.deepStrictEqual(l.reason.extra.takenSeatIds, [SEAT]);
  }
});

test('all-or-nothing: a partially-taken multi-seat hold grabs nothing', async () => {
  // Pre-hold SEAT2 as user A.
  await seatHold.hold(SHOW, [SEAT2], 1);

  // User B tries to hold [SEAT, SEAT2] — must fail because SEAT2 is taken.
  await assert.rejects(
    () => seatHold.hold(SHOW, [SEAT, SEAT2], 2),
    (err) => {
      assert.strictEqual(err.code, 'SEATS_HELD');
      assert.deepStrictEqual(err.extra.takenSeatIds, [SEAT2]);
      return true;
    }
  );

  // Crucially, SEAT must NOT have been grabbed as a side effect.
  const heldFree = await seatHold.heldSeatIdSet(SHOW, [SEAT]);
  assert.strictEqual(heldFree.has(SEAT), false, 'the free seat must be left free');
});

test('release only frees the caller-owned holds', async () => {
  await seatHold.hold(SHOW, [SEAT], 1); // owned by user 1

  // User 2 cannot release user 1's hold.
  await seatHold.release(SHOW, [SEAT], 2);
  let held = await seatHold.heldSeatIdSet(SHOW, [SEAT]);
  assert.strictEqual(held.has(SEAT), true, 'other user cannot release it');

  // Owner can.
  await seatHold.release(SHOW, [SEAT], 1);
  held = await seatHold.heldSeatIdSet(SHOW, [SEAT]);
  assert.strictEqual(held.has(SEAT), false, 'owner releases it');
});
