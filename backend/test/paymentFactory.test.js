import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPaymentProvider, _resetPaymentProvider } from '../src/services/payments/index.js';
import { MockPaymentProvider } from '../src/services/payments/MockPaymentProvider.js';
import { StripePaymentProvider } from '../src/services/payments/StripePaymentProvider.js';

test('factory returns Mock provider by default (PAYMENT_PROVIDER=mock)', () => {
  _resetPaymentProvider();
  const p = getPaymentProvider();
  assert.ok(p instanceof MockPaymentProvider);
});

test('factory memoizes the same instance', () => {
  _resetPaymentProvider();
  assert.equal(getPaymentProvider(), getPaymentProvider());
});

test('StripePaymentProvider requires a secret key', () => {
  assert.throws(() => new StripePaymentProvider(''), /requires a secret key/);
});

test('StripePaymentProvider constructs with a (fake) key and exposes createIntent', () => {
  const p = new StripePaymentProvider('sk_test_fake');
  assert.equal(typeof p.createIntent, 'function');
});
