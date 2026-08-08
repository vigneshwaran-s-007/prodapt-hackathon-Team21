// src/container.js — composition root: build services with their dependencies.
//
// This is the ONE place the concrete PaymentProvider implementation is chosen.
// Swap MockPaymentProvider for Person 4's StripePaymentProvider here and nothing
// else changes. Tests can construct BookingService directly with any provider.

const { MockPaymentProvider } = require('./adapters/paymentProvider');
const { StripePaymentProvider } = require('./adapters/stripePaymentProvider');
const { BookingService } = require('./services/booking.service');

function buildPaymentProvider() {
  if ((process.env.PAYMENT_PROVIDER || 'mock') === 'stripe') {
    if (!process.env.STRIPE_SECRET_KEY) {
      console.warn('[container] PAYMENT_PROVIDER=stripe but STRIPE_SECRET_KEY missing — falling back to mock');
      return new MockPaymentProvider();
    }
    return new StripePaymentProvider(process.env.STRIPE_SECRET_KEY);
  }
  return new MockPaymentProvider();
}

const paymentProvider = buildPaymentProvider();
const bookingService = new BookingService(paymentProvider);

module.exports = { paymentProvider, bookingService };
