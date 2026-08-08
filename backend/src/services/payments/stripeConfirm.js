import Stripe from 'stripe';
import { env } from '../../config/env.js';

// Confirm/webhook helper. Person 1 owns the POST /api/payments/confirm transaction
// and the provider_ref idempotency; this module only *yields* the provider_ref and
// the payment status so Person 1 can verify before committing.
//
// In mock mode (no Stripe key) both functions are no-key stubs that treat any ref as
// succeeded, so the confirm flow runs fully offline.

const isStripe = env.paymentProvider === 'stripe' && !!env.stripeSecretKey;
const stripe = isStripe ? new Stripe(env.stripeSecretKey) : null;

/**
 * Verify a raw Stripe webhook payload and return the provider_ref + status for a
 * payment_intent.* event. Throws if the signature is invalid (tamper protection).
 *
 * @param {Buffer|string} rawBody the raw (unparsed) request body
 * @param {string} signature      the 'stripe-signature' header
 * @returns {{ type: string, providerRef: string, status: string }}
 */
export function verifyWebhookEvent(rawBody, signature) {
  if (!isStripe) {
    // Mock mode: nothing to verify; surface a synthetic succeeded event.
    return { type: 'payment_intent.succeeded', providerRef: 'mock_pi', status: 'succeeded' };
  }
  const event = stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  const obj = event.data?.object ?? {};
  return {
    type: event.type,
    providerRef: obj.id,
    status: obj.status ?? 'unknown',
  };
}

/**
 * Retrieve a PaymentIntent by id and report whether it succeeded. Person 1 calls
 * this to verify a client-reported provider_ref before committing the booking txn.
 *
 * @param {string} paymentIntentId the provider_ref (pi_... or mock_pi_...)
 * @returns {Promise<{ providerRef: string, status: string }>}
 */
export async function getPaymentRef(paymentIntentId) {
  if (!isStripe) {
    // Mock mode: any ref is considered succeeded.
    return { providerRef: paymentIntentId, status: 'succeeded' };
  }
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  return {
    providerRef: intent.id,
    // Normalise Stripe's 'succeeded' to match payments.status ENUM.
    status: intent.status === 'succeeded' ? 'succeeded' : intent.status,
  };
}
