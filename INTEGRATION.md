# Integration Handoff — Person 4 Slice

This slice (payments + theatre-nearby) is complete and runs standalone. This document
is the checklist for the agent wiring it into the rest of the team's app (Persons 1, 2, 5).

## What Person 4 owns

| Area | Files | Frozen contract |
|---|---|---|
| Payments adapter | `backend/src/services/payments/` | `PaymentProvider.createIntent(amount, bookingId) → {clientSecret, providerRef}` |
| Confirm helper | `backend/src/services/payments/stripeConfirm.js` | yields `provider_ref` + status for Person 1's confirm txn |
| Theatre nearby | `backend/src/{repositories,services,controllers}/theatre*` | `GET /api/theatres/nearby?lat=&lng=` |
| Payment UI | `frontend/src/components/PaymentForm.jsx` | fills `<PaymentSlot/>` |
| Map UI | `frontend/src/components/TheatreMap.jsx` | fills `<TheatreMapSlot/>` |

## Integration steps

### 1. Person 1 — booking service (payments)
- Import and inject the provider: `import { getPaymentProvider } from '.../services/payments/index.js'`.
  Call `getPaymentProvider().createIntent(amount, bookingId)` inside `POST /api/bookings`.
- In `POST /api/payments/confirm`, verify the ref with
  `getPaymentRef(provider_ref)` / `verifyWebhookEvent(rawBody, sig)` from `stripeConfirm.js`
  **before** committing. Person 1 owns the MySQL txn (`SELECT ... FOR UPDATE`) and the
  `payments.provider_ref` UNIQUE idempotency — Person 4 only surfaces ref + status.
- **Then set `DEMO_ROUTES=false`** and delete `backend/src/controllers/demoController.js`
  plus its two routes in `backend/src/routes/index.js`. The demo endpoints only exist so
  this slice runs without Person 1.

### 2. Person 2 — frontend slots
- Mount `<PaymentForm clientSecret={cs} amount={amt} onSuccess={ref => ...} onError={...} />`
  in `<PaymentSlot/>`. `onSuccess` receives the `provider_ref` to pass to `/api/payments/confirm`.
- Mount `<TheatreMap onSelect={theatre => ...} />` in `<TheatreMapSlot/>`.
- `frontend/src/App.jsx` and `frontend/src/lib/api.js`'s `createBooking`/`confirmPayment`
  (the `/demo/*` calls) are the standalone harness — replace with Person 2's real checkout
  calls. `api.nearbyTheatres()` stays as-is.

### 3. Person 5 — database
- Set `THEATRES_SOURCE=db` and `MYSQL_PORT=3307` (Person 5's dev machine) to serve `/nearby`
  from the canonical `theatres` table instead of the static seed.
- The static seed in `backend/src/repositories/theatreRepository.js` and
  `backend/sql/seed.theatres.sql` are approximations — Person 5's real seed is authoritative
  in `db` mode.

## Env flags that control integration
| Var | Standalone default | Integrated value |
|---|---|---|
| `PAYMENT_PROVIDER` | `mock` | `stripe` (with `STRIPE_SECRET_KEY`) |
| `THEATRES_SOURCE` | `static` | `db` (with `MYSQL_*`, port `3307`) |
| `DEMO_ROUTES` | `true` | `false` |

## Still needs a real-world check
- **Stripe live path**: code-complete and unit-covered, but never run against a real Stripe
  test key (none available here). Do one manual run with card `4242 4242 4242 4242` once a
  `STRIPE_SECRET_KEY` is set.

## Verify before/after integration
```
cd backend  && npm install && npm test && npm start      # 13 tests pass, boots
cd frontend && npm install && npm run build               # builds clean
curl "http://localhost:4000/api/theatres/nearby?lat=13.0827&lng=80.2707"
```
