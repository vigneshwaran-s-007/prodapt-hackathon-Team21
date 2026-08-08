import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MockPaymentProvider } from '../src/services/payments/MockPaymentProvider.js';

test('createIntent returns clientSecret and providerRef (frozen shape)', async () => {
  const p = new MockPaymentProvider();
  const res = await p.createIntent(24000, 'booking123');
  assert.ok(typeof res.clientSecret === 'string' && res.clientSecret.length > 0);
  assert.ok(typeof res.providerRef === 'string' && res.providerRef.length > 0);
  // Only these two keys make up the frozen result.
  assert.deepEqual(Object.keys(res).sort(), ['clientSecret', 'providerRef']);
});

test('providerRef is unique per call', async () => {
  const p = new MockPaymentProvider();
  const a = await p.createIntent(100, 'b');
  const b = await p.createIntent(100, 'b');
  assert.notEqual(a.providerRef, b.providerRef);
});

test('refs embed the bookingId', async () => {
  const p = new MockPaymentProvider();
  const { clientSecret, providerRef } = await p.createIntent(500, 'bk-77');
  assert.ok(clientSecret.includes('bk-77'));
  assert.ok(providerRef.includes('bk-77'));
});
