// src/container.js — composition root: build services with their dependencies.
//
// This is the ONE place the concrete PaymentProvider implementation is chosen.
// Swap MockPaymentProvider for Person 4's StripePaymentProvider here and nothing
// else changes. Tests can construct BookingService directly with any provider.

const { MockPaymentProvider } = require('./adapters/paymentProvider');
const { BookingService } = require('./services/booking.service');

const paymentProvider = new MockPaymentProvider();
const bookingService = new BookingService(paymentProvider);

module.exports = { paymentProvider, bookingService };
