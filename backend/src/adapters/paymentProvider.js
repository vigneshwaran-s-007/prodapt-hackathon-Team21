// src/adapters/paymentProvider.js — the frozen PaymentProvider interface + a Mock.
//
//   PaymentProvider {
//     createIntent(amount, bookingId) -> { clientSecret, providerRef }
//   }
//
// Person 4 will add a StripePaymentProvider with the SAME signature. The booking
// service depends ONLY on this shape (dependency-injected), never on any SDK, so
// swapping Stripe in requires zero changes at the call site.

const { v4: uuidv4 } = require('uuid');

class MockPaymentProvider {
  /**
   * @param {number|string} amount    total to charge
   * @param {number}        bookingId our booking id (for traceability)
   * @returns {Promise<{clientSecret: string, providerRef: string}>}
   */
  async createIntent(amount, bookingId) {
    const id = uuidv4().replace(/-/g, '');
    return {
      clientSecret: `mock_cs_${id}`,
      providerRef: `mock_pi_${bookingId}_${id.slice(0, 12)}`,
    };
  }

  get name() {
    return 'mock';
  }
}

module.exports = { MockPaymentProvider };
