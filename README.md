# Movie Booking — Person 4 Slice

Payments (Stripe test + Mock) and theatre-nearby (Haversine ranking + Google Maps UI)
for the AI movie-booking system. Runs standalone with **zero external keys and zero infra**.

## Quick start

```bash
# Backend (mock payments + static theatres by default)
cd backend
npm install
npm test          # 13 unit tests
npm start         # http://localhost:4000

# Frontend (Vite demo harness on http://localhost:5173)
cd ../frontend
npm install
npm run dev
```

Copy `.env.example` to `backend/.env` and `frontend/.env` to customize. Everything
defaults to mock/offline mode.

## What's here
- `backend/` — Express API: `PaymentProvider` (Stripe + Mock), `GET /api/theatres/nearby`,
  confirm helper, demo endpoints (toggle with `DEMO_ROUTES`).
- `frontend/` — React + Vite: `PaymentForm` and `TheatreMap` components + a demo harness.
- `backend/sql/` — theatres schema + seed (loaded by `docker compose up`).
- `INTEGRATION.md` — handoff checklist for wiring this into the full team app.

## Endpoints
- `GET  /api/health`
- `GET  /api/theatres/nearby?lat=&lng=` → `[{id,name,lat,lng,distance_km}]` (sorted)
- `POST /api/demo/bookings` / `POST /api/demo/payments/confirm` — demo-only, removed at integration

## Optional modes
- Real Stripe: `PAYMENT_PROVIDER=stripe` + `STRIPE_SECRET_KEY`; frontend `VITE_PAYMENT_MODE=stripe` + `VITE_STRIPE_PK`.
- Real DB: `THEATRES_SOURCE=db` + `MYSQL_*` (port `3307` on Person 5's machine); `docker compose up -d`.
- Google Maps: set `VITE_GOOGLE_MAPS_API_KEY` (without it, the map degrades to a clickable list).

See `INTEGRATION.md` for the full handoff.
