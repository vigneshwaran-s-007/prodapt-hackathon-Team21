// FROZEN ADAPTER INTERFACE — do not change without updating the shared contract block.
//
//   PaymentProvider { createIntent(amount, bookingId) → {clientSecret, providerRef} }
//
// Person 1's booking service INJECTS an implementation of this interface, so the
// signature must match exactly. Two implementations exist: StripePaymentProvider
// (real test-mode) and MockPaymentProvider (offline, always succeeds), toggled by
// the PAYMENT_PROVIDER env var via ./index.js.
//
// This file documents the contract; JS has no interfaces, so it is intentionally
// just a JSDoc typedef + a base class that throws if used directly.

/**
 * @typedef {Object} PaymentIntentResult
 * @property {string} clientSecret Secret the frontend uses to confirm the payment.
 * @property {string} providerRef  Idempotency key stored as payments.provider_ref (Person 1).
 */

/**
 * @interface PaymentProvider
 */
export class PaymentProvider {
  /**
   * @param {number} amount    charge amount in the smallest currency unit (paise)
   * @param {number|string} bookingId booking this intent is for
   * @returns {Promise<PaymentIntentResult>}
   */
  // eslint-disable-next-line no-unused-vars
  async createIntent(amount, bookingId) {
    throw new Error('PaymentProvider.createIntent must be implemented by a subclass');
  }
}
