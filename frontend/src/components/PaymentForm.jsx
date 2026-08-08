import React, { useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

// PaymentForm — fills Person 2's <PaymentSlot/>.
//
// Props:
//   clientSecret        string  — from POST /api/bookings (Person 1) / demo endpoint
//   amount              number  — display only
//   onSuccess(ref)      called with the provider_ref once payment succeeds
//   onError(err)        optional error callback
//
// Two modes, chosen by VITE_PAYMENT_MODE (or a mock-looking clientSecret):
//   - mock:   renders a "Pay (mock)" button that simulates success. No keys needed.
//   - stripe: renders Stripe.js CardElement and confirms the card. Card data lives
//             only inside Stripe's iframe — it never touches our React state or DB.

const PAYMENT_MODE = import.meta.env.VITE_PAYMENT_MODE || 'mock';
const STRIPE_PK = import.meta.env.VITE_STRIPE_PK || '';

const isMock = (clientSecret) =>
  PAYMENT_MODE !== 'stripe' || !STRIPE_PK || String(clientSecret).startsWith('mock_');

// Lazily create the Stripe instance once (only in stripe mode).
let stripePromise = null;
const getStripe = () => {
  if (!stripePromise && STRIPE_PK) stripePromise = loadStripe(STRIPE_PK);
  return stripePromise;
};

function MockPay({ amount, clientSecret, onSuccess }) {
  const [busy, setBusy] = useState(false);
  const pay = () => {
    setBusy(true);
    // Simulate a network round-trip, then succeed. The provider_ref mirrors the
    // backend MockPaymentProvider's convention.
    setTimeout(() => {
      const ref = String(clientSecret).replace('mock_cs_', 'mock_pi_');
      onSuccess(ref);
      setBusy(false);
    }, 400);
  };
  return (
    <div>
      <p>Amount: ₹{(amount / 100).toFixed(2)} (mock mode — no real charge)</p>
      <button onClick={pay} disabled={busy}>
        {busy ? 'Processing…' : 'Pay (mock)'}
      </button>
    </div>
  );
}

function StripeCardForm({ amount, clientSecret, onSuccess, onError }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(
      clientSecret,
      { payment_method: { card: elements.getElement(CardElement) } }
    );
    setBusy(false);
    if (stripeError) {
      setError(stripeError.message);
      onError?.(stripeError);
      return;
    }
    if (paymentIntent?.status === 'succeeded') {
      onSuccess(paymentIntent.id); // paymentIntent.id === provider_ref
    }
  };

  return (
    <form onSubmit={submit}>
      <p>Amount: ₹{(amount / 100).toFixed(2)}</p>
      <div style={{ border: '1px solid #ccc', padding: 12, borderRadius: 6, maxWidth: 400 }}>
        <CardElement options={{ hidePostalCode: true }} />
      </div>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <button type="submit" disabled={!stripe || busy} style={{ marginTop: 12 }}>
        {busy ? 'Processing…' : 'Pay'}
      </button>
      <p style={{ fontSize: 12, color: '#666' }}>Test card: 4242 4242 4242 4242</p>
    </form>
  );
}

export default function PaymentForm({ clientSecret, amount = 0, onSuccess, onError }) {
  const mock = useMemo(() => isMock(clientSecret), [clientSecret]);

  if (mock) {
    return <MockPay amount={amount} clientSecret={clientSecret} onSuccess={onSuccess} />;
  }

  return (
    <Elements stripe={getStripe()} options={{ clientSecret }}>
      <StripeCardForm
        amount={amount}
        clientSecret={clientSecret}
        onSuccess={onSuccess}
        onError={onError}
      />
    </Elements>
  );
}
