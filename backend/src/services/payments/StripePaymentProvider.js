import Stripe from 'stripe';
import { PaymentProvider } from './PaymentProvider.js';

// Real Stripe test-mode provider. Creates a PaymentIntent and hands back its
// client_secret (for the frontend to confirm the card) and its id (pi_...), which
// Person 1 stores as payments.provider_ref for idempotency. Card details are entered
// directly into Stripe's iframe on the frontend and NEVER touch our backend or DB.
export class StripePaymentProvider extends PaymentProvider {
  /**
   * @param {string} secretKey Stripe secret key (test mode).
   * @param {string} [currency] ISO currency, default 'inr'.
   */
  constructor(secretKey, currency = 'inr') {
    super();
    if (!secretKey) {
      throw new Error('StripePaymentProvider requires a secret key');
    }
    this.stripe = new Stripe(secretKey);
    this.currency = currency;
  }

  /**
   * @param {number} amount charge amount in the smallest currency unit (paise/cents)
   * @param {number|string} bookingId
   * @returns {Promise<{clientSecret: string, providerRef: string}>}
   */
  async createIntent(amount, bookingId) {
    const intent = await this.stripe.paymentIntents.create({
      amount: Math.round(amount),
      currency: this.currency,
      metadata: { bookingId: String(bookingId) },
      automatic_payment_methods: { enabled: true },
    });
    return {
      clientSecret: intent.client_secret,
      providerRef: intent.id,
    };
  }
}
