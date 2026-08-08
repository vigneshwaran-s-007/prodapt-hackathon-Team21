import { env } from '../../config/env.js';
import { MockPaymentProvider } from './MockPaymentProvider.js';
import { StripePaymentProvider } from './StripePaymentProvider.js';

// Factory returning the configured PaymentProvider. env.js already downgrades
// PAYMENT_PROVIDER=stripe to 'mock' (loudly) when STRIPE_SECRET_KEY is empty, so
// selecting 'stripe' here is safe. This single instance is what Person 1's booking
// service injects — depend on the interface, never on the SDKs directly.
let cached = null;

export function getPaymentProvider() {
  if (cached) return cached;
  cached =
    env.paymentProvider === 'stripe'
      ? new StripePaymentProvider(env.stripeSecretKey)
      : new MockPaymentProvider();
  return cached;
}

// Test seam: lets unit tests reset the memoized instance between cases.
export function _resetPaymentProvider() {
  cached = null;
}
