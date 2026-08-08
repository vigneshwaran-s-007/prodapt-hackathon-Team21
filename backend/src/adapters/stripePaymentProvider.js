// StripePaymentProvider — real Stripe test-mode impl of the frozen PaymentProvider interface.
// Card data never touches our DB; only providerRef (pi_...) is stored by Person 1's confirm txn.
const Stripe = require('stripe');

class StripePaymentProvider {
  constructor(secretKey, currency = 'inr') {
    if (!secretKey) throw new Error('StripePaymentProvider requires a secret key');
    this.stripe = new Stripe(secretKey);
    this.currency = currency;
  }

  async createIntent(amount, bookingId) {
    const intent = await this.stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: this.currency,
      metadata: { bookingId: String(bookingId) },
      automatic_payment_methods: { enabled: true },
    });
    return { clientSecret: intent.client_secret, providerRef: intent.id };
  }

  get name() { return 'stripe'; }
}

module.exports = { StripePaymentProvider };
