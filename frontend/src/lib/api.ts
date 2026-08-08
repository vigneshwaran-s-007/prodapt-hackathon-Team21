// src/lib/api.ts — the single gateway to the backend API.
//
// Calls go to same-origin `/api/*` (Vite proxies to the backend), so there is
// no CORS and no token in the URL. The JWT + refresh token live in localStorage;
// a 401 triggers one transparent refresh-and-retry.

const JWT_KEY = 'cineai_jwt';
const REFRESH_KEY = 'cineai_refresh';

export const tokens = {
  get jwt() { return localStorage.getItem(JWT_KEY); },
  get refresh() { return localStorage.getItem(REFRESH_KEY); },
  set({ jwt, refreshToken }: { jwt: string; refreshToken?: string }) {
    localStorage.setItem(JWT_KEY, jwt);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear() { localStorage.removeItem(JWT_KEY); localStorage.removeItem(REFRESH_KEY); },
  get isAuthed() { return Boolean(localStorage.getItem(JWT_KEY)); },
};

export class ApiError extends Error {
  status: number;
  code: string;
  extra: Record<string, unknown>;
  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = tokens.refresh;
  if (!refreshToken) return false;
  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  tokens.set({ jwt: data.jwt });
  return true;
}

async function request<T>(method: string, path: string, body?: unknown, _retried = false): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tokens.jwt) headers.Authorization = `Bearer ${tokens.jwt}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 401 && !_retried && (await tryRefresh())) {
    return request<T>(method, path, body, true);
  }

  if (res.status === 204) return undefined as T;

  let json: any = null;
  try { json = await res.json(); } catch { /* empty body */ }

  if (!res.ok) {
    const err = json?.error || {};
    throw new ApiError(res.status, err.code || 'ERROR', err.message || res.statusText, err);
  }
  return json as T;
}

// ---- normalized types (DECIMALs arrive as strings; we coerce to number) ----
export type Movie = { id: number; title: string; genre: string; language: string; poster_url: string; rating: number };
export type Show = { id: number; theatre: string; start_time: string; base_price: number };
export type MovieDetail = Movie & { synopsis: string; runtime: number; status: string; shows: Show[] };
export type ShowContext = { id: number; screen: string; start_time: string; base_price: number; movie: string; theatre: string };
export type SeatStatus = 'free' | 'held' | 'booked';
export type Seat = { id: number; row: string; number: number; seat_type: 'regular' | 'premium' | 'recliner'; price: number; status: SeatStatus };
export type Preferences = { genres: string[]; languages: string[]; seat_position: string; seat_side: string; budget_tier: string };
export type TicketSeat = { row: string; number: number; seat_type: string };
export type BookingHistory = { id: number; movie: string; showtime: string; seats: TicketSeat[]; status: string };
export type Ticket = { bookingId: number; movie: string; theatre: string; showtime: string; seats: TicketSeat[]; total_amount: string; status: string };

const num = (v: unknown) => (v == null ? 0 : Number(v));

// ---- auth ----
export async function devLogin(userId = 1) {
  const data = await request<{ jwt: string; refreshToken: string; isNewUser: boolean }>(
    'POST', '/auth/dev-login', { userId }
  );
  tokens.set({ jwt: data.jwt, refreshToken: data.refreshToken });
  return data;
}
export function logout() { tokens.clear(); }

// ---- preferences ----
export async function getPreferences(): Promise<Preferences | null> {
  try {
    return await request<Preferences>('GET', '/me/preferences');
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null; // drives onboarding
    throw e;
  }
}
export function savePreferences(p: Preferences) {
  return request<Preferences>('POST', '/me/preferences', p);
}

// ---- movies ----
export async function getMovies(status = 'now_showing'): Promise<Movie[]> {
  const rows = await request<Movie[]>('GET', `/movies?status=${status}`);
  return rows.map((m) => ({ ...m, rating: num(m.rating) }));
}
export async function getMovie(id: number | string): Promise<MovieDetail> {
  const m = await request<MovieDetail>('GET', `/movies/${id}`);
  return { ...m, rating: num(m.rating), shows: m.shows.map((s) => ({ ...s, base_price: num(s.base_price) })) };
}

// ---- shows / seats ----
export async function getShow(showId: number | string): Promise<ShowContext> {
  const s = await request<ShowContext>('GET', `/shows/${showId}`);
  return { ...s, base_price: num(s.base_price) };
}
export async function getSeats(showId: number | string): Promise<Seat[]> {
  const rows = await request<Seat[]>('GET', `/shows/${showId}/seats`);
  return rows.map((s) => ({ ...s, price: num(s.price) }));
}

// ---- holds ----
export function holdSeats(showId: number, seatIds: number[]) {
  return request<{ holdId: string; expiresAt: string }>('POST', '/holds', { showId, seatIds });
}
export function releaseSeats(showId: number, seatIds: number[]) {
  return request<void>('DELETE', '/holds', { showId, seatIds });
}

// ---- booking + payment ----
export function createBooking(showId: number, seatIds: number[]) {
  return request<{ bookingId: number; amount: string; clientSecret: string }>(
    'POST', '/bookings', { showId, seatIds }
  );
}
/**
 * Confirm payment. For the MOCK provider the ref is deterministic
 * (`mock_pi_{bookingId}`) — this is the client-side mock-payment step that
 * Stripe.js will later replace (Stripe hands back the real PaymentIntent id).
 */
export function confirmPayment(bookingId: number, providerRef?: string) {
  return request<{ status: string; ticket: Ticket }>(
    'POST', '/payments/confirm', { bookingId, provider_ref: providerRef || `mock_pi_${bookingId}` }
  );
}
export function getBookings() {
  return request<BookingHistory[]>('GET', '/bookings');
}

// ---- theatres ----
export function getNearbyTheatres(lat: number, lng: number) {
  return request<{ id: number; name: string; lat: number; lng: number; distance_km: number }[]>(
    'GET', `/theatres/nearby?lat=${lat}&lng=${lng}`
  );
}

// ---- AI ----
export type AiDirective = {
  action: string;
  showId?: number;
  suggestedSeatIds?: number[];
  genre?: string;
  message?: string;
};
export type AiIntentResponse = {
  intent: string;
  params: Record<string, unknown>;
  directive: AiDirective;
};
export function aiIntent(message: string, context: Record<string, unknown> = {}) {
  return request<AiIntentResponse>('POST', '/ai/intent', { message, context });
}

// ---- recommendations ----
export type Recommendation = { movie_id: number; reason: string };
export function getRecommendations() {
  return request<Recommendation[]>('GET', '/recommendations');
}
