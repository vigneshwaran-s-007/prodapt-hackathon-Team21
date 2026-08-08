import React, { useState } from 'react';
import TheatreMap from './components/TheatreMap.jsx';
import PaymentForm from './components/PaymentForm.jsx';
import { api } from './lib/api.js';

// DEMO HARNESS — stands in for Person 2's checkout page so the two Person 4
// components (TheatreMap, PaymentForm) can be exercised end-to-end standalone.
// In the real app, Person 2 mounts these components in <TheatreMapSlot/> and
// <PaymentSlot/>; this file is not shipped into the integrated app.

const DEMO_AMOUNT = 24000; // ₹240.00 in paise

export default function App() {
  const [theatre, setTheatre] = useState(null);
  const [checkout, setCheckout] = useState(null); // {bookingId, amount, clientSecret}
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState(null);

  const startCheckout = async () => {
    setError(null);
    try {
      const booking = await api.createBooking(DEMO_AMOUNT);
      setCheckout(booking);
    } catch (e) {
      setError(e.message);
    }
  };

  const onPaid = async (providerRef) => {
    try {
      const res = await api.confirmPayment(checkout.bookingId, providerRef);
      setTicket(res.ticket);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 640, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Person 4 — Demo</h1>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      <section>
        <h2>1. Nearby theatres</h2>
        <TheatreMap onSelect={setTheatre} />
        {theatre && (
          <p>
            Selected: <strong>{theatre.name}</strong> ({theatre.distance_km} km)
          </p>
        )}
      </section>

      <section style={{ marginTop: 32 }}>
        <h2>2. Payment</h2>
        {!checkout && (
          <button onClick={startCheckout} disabled={!theatre}>
            {theatre ? 'Proceed to checkout' : 'Select a theatre first'}
          </button>
        )}
        {checkout && !ticket && (
          <PaymentForm
            clientSecret={checkout.clientSecret}
            amount={checkout.amount}
            onSuccess={onPaid}
            onError={(e) => setError(e.message || 'Payment failed')}
          />
        )}
        {ticket && (
          <div style={{ background: '#f0fff4', border: '1px solid #9ae6b4', padding: 16, borderRadius: 8 }}>
            <h3>🎟️ Ticket confirmed</h3>
            <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(ticket, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
