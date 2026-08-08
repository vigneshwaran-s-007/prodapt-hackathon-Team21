import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearby } from '../src/services/theatreService.js';

// Fake repo returning lat/lng as STRINGS (as mysql2 does for DECIMAL) to prove the
// service coerces them to Numbers.
const fakeRepo = {
  async findAll() {
    return [
      { id: 1, name: 'Far', location: 'x', lat: '12.9516', lng: '80.1462', screens: 2 },
      { id: 2, name: 'Near', location: 'y', lat: '13.0810', lng: '80.2700', screens: 4 },
      { id: 3, name: 'Mid', location: 'z', lat: '13.0503', lng: '80.2121', screens: 5 },
    ];
  },
};

test('results are sorted by distance_km ascending', async () => {
  const res = await nearby(13.0827, 80.2707, fakeRepo);
  const dists = res.map((r) => r.distance_km);
  const sorted = [...dists].sort((a, b) => a - b);
  assert.deepEqual(dists, sorted);
  assert.equal(res[0].name, 'Near');
});

test('lat/lng are Numbers even when repo returns DECIMAL strings', async () => {
  const res = await nearby(13.0827, 80.2707, fakeRepo);
  for (const r of res) {
    assert.equal(typeof r.lat, 'number');
    assert.equal(typeof r.lng, 'number');
    assert.equal(typeof r.distance_km, 'number');
  }
});

test('response has exactly the frozen keys', async () => {
  const res = await nearby(13.0827, 80.2707, fakeRepo);
  assert.deepEqual(Object.keys(res[0]).sort(), ['distance_km', 'id', 'lat', 'lng', 'name']);
});
