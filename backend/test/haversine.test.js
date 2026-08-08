import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haversineKm } from '../src/lib/haversine.js';

test('zero distance for identical points', () => {
  assert.equal(haversineKm(13.0827, 80.2707, 13.0827, 80.2707), 0);
});

test('is symmetric', () => {
  const a = haversineKm(13.0827, 80.2707, 12.9516, 80.1462);
  const b = haversineKm(12.9516, 80.1462, 13.0827, 80.2707);
  assert.ok(Math.abs(a - b) < 1e-9);
});

test('known Chennai distance within tolerance', () => {
  // Chennai Central (~13.0827,80.2707) to Chromepet (~12.9516,80.1462) ≈ 19-20 km
  const d = haversineKm(13.0827, 80.2707, 12.9516, 80.1462);
  assert.ok(d > 18 && d < 22, `expected ~19-20km, got ${d}`);
});
