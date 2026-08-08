# Integration Setup — `integration-payments-ai` branch

This branch merges **Person 1's backend core** + **Person 4's payments & theatre-nearby** +
**the AI assistant (vaishika-db)** into one runnable backend. All frozen API endpoints are live.

Your job: wire the `ai-movie-booking` frontend to this backend.

---

## What's on this branch

| New endpoint | Owner | Notes |
|---|---|---|
| `GET /api/theatres/nearby?lat=&lng=` | Person 4 | Haversine-ranked, numeric coords |
| `POST /api/ai/intent` | AI (vaishika-db) | NL → `{intent, params, directive}` |
| `GET /api/recommendations` | AI (vaishika-db) | Auth required, cached per user |

All existing endpoints (`/auth`, `/me`, `/movies`, `/shows`, `/holds`, `/bookings`,
`/payments/confirm`, `/bookings` history) are unchanged from the `backend` branch.

---

## Run the backend (zero external keys)

```bash
# 1. Start infra (MySQL on 3307 + Redis)
docker compose up -d
docker compose ps          # wait for both 'healthy'

# 2. Install, migrate, start
cd backend
npm install
npm run migrate            # creates DB, schema, seed data
npm start                  # http://localhost:4000
```

Defaults: `PAYMENT_PROVIDER=mock`, `AI_PROVIDER=mock`, `CACHE_PROVIDER=real`.
Everything works with no Stripe or Anthropic key.

---

## Wire the frontend (`ai-movie-booking` branch)

### Step 1 — Merge this branch in
```bash
git checkout ai-movie-booking
git fetch origin
git merge origin/integration-payments-ai --no-ff
```
No file conflicts — backend and frontend are in separate folders.

### Step 2 — Frontend env
Create `frontend/.env`:
```
VITE_API_BASE=http://localhost:4000/api

# Payment mode: mock (default) or stripe
VITE_PAYMENT_MODE=mock
# VITE_STRIPE_PK=pk_test_...   # only needed for real Stripe

# Optional — without this the theatre map degrades to a clickable list (still works)
# VITE_GOOGLE_MAPS_API_KEY=your-key

# Demo fallback location (Chennai) if geolocation is denied
VITE_DEMO_LATLNG=13.0827,80.2707
```

### Step 3 — Mount the two UI components
Copy from `person4-payments-theatres` branch:
- `frontend/src/components/PaymentForm.jsx` → mount at `<PaymentSlot />`
- `frontend/src/components/TheatreMap.jsx`  → mount at `<TheatreMapSlot />`

**PaymentSlot props:**
```jsx
<PaymentForm
  clientSecret={checkout.clientSecret}   // from POST /api/bookings
  amount={checkout.amount}
  onSuccess={(providerRef) => { /* call POST /api/payments/confirm */ }}
  onError={(err) => { /* show error */ }}
/>
```

**TheatreMapSlot props:**
```jsx
<TheatreMap onSelect={(theatre) => { /* {id,name,lat,lng,distance_km} */ }} />
```

### Step 4 — AI assistant wiring
The `CommandBar` / `AssistantSeatButton` components (already on `ai-movie-booking`) call:
```
POST /api/ai/intent  { message: "2 aisle seats, cheapest friday evening show", context: {} }
```
Response: `{ intent, params, directive: { action, showId, suggestedSeatIds } }`

- `action === 'navigate_to_seatmap'` → navigate to seat map for `showId`, pre-select `suggestedSeatIds`
- `action === 'filter_showcase'`     → filter movie list by `genre`
- `action === 'suggest_theatre'`     → open the TheatreMap

### Step 5 — Run the full stack
```bash
# Terminal 1 (already running from above)
cd backend && npm start

# Terminal 2
cd frontend && npm install && npm run dev   # http://localhost:5173
```

---

## Optional: real keys

| Feature | Env vars to set |
|---|---|
| Real Stripe payments | `PAYMENT_PROVIDER=stripe` + `STRIPE_SECRET_KEY=sk_test_...` in root `.env`; `VITE_PAYMENT_MODE=stripe` + `VITE_STRIPE_PK=pk_test_...` in `frontend/.env`. Test card: `4242 4242 4242 4242` |
| Real Claude Haiku AI | `AI_PROVIDER=haiku` + `ANTHROPIC_API_KEY=sk-ant-...` in root `.env` |
| Google Maps markers | `VITE_GOOGLE_MAPS_API_KEY=...` in `frontend/.env` (without it, a ranked list renders instead) |

---

## MySQL port note
On the original dev machine MySQL is on host port **3307** (not 3306). The root `.env`
already has `MYSQL_PORT=3307`. On a fresh machine with Docker, port 3306 is free — change
it back to `3306` in `.env` and in `docker-compose.yml` if needed.

---

## Golden-path smoke test (backend only, no frontend needed)
```bash
# Get a JWT for demo user 1
JWT=$(curl -s localhost:4000/api/auth/dev-login \
  -H 'Content-Type: application/json' -d '{"userId":1}' \
  | python -c "import sys,json;print(json.load(sys.stdin)['jwt'])")

# AI intent → resolves cheapest Friday show from real DB
curl -s localhost:4000/api/ai/intent \
  -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' \
  -d '{"message":"2 aisle seats, cheapest friday evening show","context":{}}'

# Nearby theatres
curl -s "localhost:4000/api/theatres/nearby?lat=13.0827&lng=80.2707"

# Recommendations
curl -s localhost:4000/api/recommendations -H "Authorization: Bearer $JWT"
```
