// Thin fetch helper. Reads the API base from VITE_API_BASE and attaches a JWT if
// one is present (Person 1/Person 3 will populate localStorage.jwt in the real app).
// Parses the frozen error shape { error: { code, message } } into thrown Errors.
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const token = localStorage.getItem('jwt');
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const body = isJson ? await res.json() : null;
  if (!res.ok) {
    const message = body?.error?.message || `Request failed (${res.status})`;
    const err = new Error(message);
    err.code = body?.error?.code;
    throw err;
  }
  return body;
}

export const api = {
  nearbyTheatres: (lat, lng) =>
    request(`/theatres/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
  // DEMO-only endpoints (stand in for Person 1's real booking/confirm).
  createBooking: (amount) =>
    request('/demo/bookings', { method: 'POST', body: JSON.stringify({ amount }) }),
  confirmPayment: (bookingId, provider_ref) =>
    request('/demo/payments/confirm', {
      method: 'POST',
      body: JSON.stringify({ bookingId, provider_ref }),
    }),
};
