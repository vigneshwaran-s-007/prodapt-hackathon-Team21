// src/adapters/paymentProvider.js — the frozen PaymentProvider interface + a Mock.
//
//   PaymentProvider {
//     createIntent(amount, bookingId) -> { clientSecret, providerRef }
//   }
//
// Person 4 will add a StripePaymentProvider with the SAME signature. The booking
// service depends ONLY on this shape (dependency-injected), never on any SDK, so
// swapping Stripe in requires zero changes at the call site.

class MockPaymentProvider {
  /**
   * @param {number|string} amount    total to charge
   * @param {number}        bookingId our booking id (for traceability)
   * @returns {Promise<{clientSecret: string, providerRef: string}>}
   *
   * The ref is DETERMINISTIC (`mock_pi_{bookingId}`) so the offline demo works
   * end-to-end: the frontend's mock-payment step can reproduce it to call
   * /payments/confirm, exactly as Stripe.js would hand back a PaymentIntent id.
   * Person 4's StripePaymentProvider will return a real, opaque ref instead —
   * at which point the frontend switches to Stripe.js and stops deriving it.
   * provider_ref UNIQUE still holds: one payment intent per booking.
   */
  async createIntent(amount, bookingId) {
    return {
      clientSecret: `mock_cs_${bookingId}`,
      providerRef: `mock_pi_${bookingId}`,
    };
  }

  get name() {
    return 'mock';
  }
}

module.exports = { MockPaymentProvider };
