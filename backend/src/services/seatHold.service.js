// src/services/seatHold.service.js — Redis seat holds (Defense layer 1).
//
// A hold is a Redis key `hold:show:{showId}:seat:{seatId}` whose value is
// "{userId}:{holdId}" and which auto-expires after holdTtlSeconds (5 min).
//
// The multi-seat grab is ALL-OR-NOTHING and done in a single Lua script so it
// is atomic against concurrent holders: either every requested seat is free and
// we take them all, or none are taken and we report which were already held.
// App-level looping with per-key SET NX could interleave and leave partial
// holds; the Lua script cannot.

const { v4: uuidv4 } = require('uuid');
const redis = require('../../db/redis');
const env = require('../config/env');
const { conflict } = require('../utils/errors');

const key = (showId, seatId) => `hold:show:${showId}:seat:${seatId}`;
const seatIdFromKey = (k) => Number(k.slice(k.lastIndexOf(':') + 1));

// Atomically acquire all keys, or none. Returns the list of keys that were
// already held BY A DIFFERENT USER (empty array = success).
//
// Re-entrant for the same owner: a seat already held by this user is NOT a
// conflict — we simply refresh its TTL. This lets a user re-open checkout (or
// retry after a transient error) without self-conflicting on their own hold.
// ARGV: [1]=value "userId:holdId", [2]=ttl seconds, [3]=owner prefix "userId:"
const ACQUIRE_LUA = `
local owner = ARGV[3]
local olen = string.len(owner)
for i = 1, #KEYS do
  local v = redis.call('GET', KEYS[i])
  if v and string.sub(v, 1, olen) ~= owner then
    local taken = {}
    for j = 1, #KEYS do
      local vj = redis.call('GET', KEYS[j])
      if vj and string.sub(vj, 1, olen) ~= owner then
        taken[#taken + 1] = KEYS[j]
      end
    end
    return taken
  end
end
for i = 1, #KEYS do
  redis.call('SET', KEYS[i], ARGV[1], 'EX', ARGV[2])
end
return {}
`;

// Delete only the keys this user owns (value prefix "{userId}:").
const RELEASE_LUA = `
local owner = ARGV[1]
for i = 1, #KEYS do
  local v = redis.call('GET', KEYS[i])
  if v then
    local sep = string.find(v, ':', 1, true)
    if sep and string.sub(v, 1, sep - 1) == owner then
      redis.call('DEL', KEYS[i])
    end
  end
end
return 1
`;

/**
 * Try to hold all seats for a user. On success returns { holdId, expiresAt }.
 * On any conflict throws a 409 AppError with { takenSeatIds }.
 */
async function hold(showId, seatIds, userId) {
  const holdId = uuidv4();
  const value = `${userId}:${holdId}`;
  const ownerPrefix = `${userId}:`;
  const keys = seatIds.map((id) => key(showId, id));

  const takenKeys = await redis.eval(ACQUIRE_LUA, keys.length, ...keys, value, env.holdTtlSeconds, ownerPrefix);

  if (Array.isArray(takenKeys) && takenKeys.length > 0) {
    const takenSeatIds = takenKeys.map(seatIdFromKey);
    throw conflict('SEATS_HELD', 'One or more seats are already held', { takenSeatIds });
  }

  const expiresAt = new Date(Date.now() + env.holdTtlSeconds * 1000).toISOString();
  return { holdId, expiresAt };
}

/** Release the user's holds on the given seats. Idempotent; ignores others'. */
async function release(showId, seatIds, userId) {
  const keys = seatIds.map((id) => key(showId, id));
  if (keys.length === 0) return;
  await redis.eval(RELEASE_LUA, keys.length, ...keys, String(userId));
}

/** Delete holds outright (used after a booking is confirmed). */
async function clear(showId, seatIds) {
  const keys = seatIds.map((id) => key(showId, id));
  if (keys.length === 0) return;
  await redis.del(...keys);
}

/**
 * Which of these seats are currently held (by anyone). Returns a Set of seatId.
 * Used to compute live availability.
 */
async function heldSeatIdSet(showId, seatIds) {
  const held = new Set();
  if (seatIds.length === 0) return held;
  const pipeline = redis.pipeline();
  for (const id of seatIds) pipeline.exists(key(showId, id));
  const results = await pipeline.exec(); // [[err, 0|1], ...] in order
  results.forEach(([, exists], i) => {
    if (exists === 1) held.add(seatIds[i]);
  });
  return held;
}

/** True only if EVERY seat is currently held by this specific user. */
async function ownsAll(showId, seatIds, userId) {
  if (seatIds.length === 0) return false;
  const values = await redis.mget(...seatIds.map((id) => key(showId, id)));
  return values.every((v) => typeof v === 'string' && v.startsWith(`${userId}:`));
}

module.exports = { hold, release, clear, heldSeatIdSet, ownsAll, key };
