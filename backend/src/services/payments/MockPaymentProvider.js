import { randomBytes } from 'node:crypto';
import { PaymentProvider } from './PaymentProvider.js';

// Offline payment provider. Requires no Stripe key and always "succeeds" — it just
// mints a fake clientSecret + providerRef so the whole slice runs with zero external
// keys. Card data never exists here; there is nothing to store.
export class MockPaymentProvider extends PaymentProvider {
  /**
   * @param {number} amount
   * @param {number|string} bookingId
   * @returns {Promise<{clientSecret: string, providerRef: string}>}
   */
  async createIntent(amount, bookingId) {
    const nonce = randomBytes(8).toString('hex');
    return {
      clientSecret: `mock_cs_${bookingId}_${nonce}`,
      providerRef: `mock_pi_${bookingId}_${nonce}`,
    };
  }
}
