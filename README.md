# Team21 — Movie Ticket Booking

Prodapt hackathon. Contains the **database layer** and the **backend core**
(auth, seat holds, booking lifecycle, concurrency). Payments/AI/Maps live behind
adapter interfaces; the frontend gets its own folder later.

## Stack

- **MySQL 8** (InnoDB) — source of truth for money & seats
- **Redis 7** — seat holds, cache, rate limiting (ephemeral only)
- **Node.js + Express** with the raw **`mysql2`** driver + pooling (no ORM)
- **`ioredis`** for Redis · **Passport** Google OAuth + **JWT** · **Zod** validation

## Layout

```
backend/
  db/
    schema.sql        full MySQL schema (dropped + recreated on migrate)
    seed.sql          GENERATED demo data (npm run seed:generate to rebuild)
    generate-seed.js  produces seed.sql deterministically
    pool.js           mysql2 pool + query/getConnection helpers
    redis.js          ioredis client
    migrate.js        runs schema.sql then seed.sql (safe to re-run in dev)
  src/
    config/  middleware/  repositories/  services/  adapters/  controllers/  routes/
    app.js   server.js   container.js
  test/               node:test concurrency suites
docker-compose.yml    MySQL 8 + Redis 7 (infra only, at repo root)
.env / .env.example   every required env var (root — shared by compose + backend)
docs/DATABASE.md      full schema + endpoint reference
```

## Getting started

```bash
# 1. env (at repo ROOT — shared by docker-compose and the backend)
cp .env.example .env

# 2. start MySQL + Redis
docker compose up -d
docker compose ps          # wait for both 'healthy'

# 3. install + migrate + run (from backend/)
cd backend
npm install
npm run migrate            # creates DB, applies schema, loads seed
npm run dev                # server on http://localhost:4000
```

`npm run migrate` prints a summary like:
```
✓ migration complete: { movies: 40, theatres: 12, shows: 113, seats: 11300, ... }
```

> **Note:** if host port 3306 is taken, `.env` maps MySQL to **3307** (already set on
> the dev machine). `.env.example` documents the standard 3306.

## API (backend core — Person 1)

Base URL `http://localhost:4000/api`. All errors: `{ error: { code, message } }`.

| Method | Path | Auth | Body / Notes |
|---|---|---|---|
| GET  | `/auth/google` · `/auth/google/callback` | – | Google OAuth → `{ jwt, refreshToken, isNewUser }` |
| POST | `/auth/refresh` | – | `{ refreshToken }` → `{ jwt }` |
| POST | `/auth/dev-login` | – (dev only) | `{ userId }` → `{ jwt, refreshToken, isNewUser }` |
| GET  | `/me/preferences` | ✔ | prefs or 404 |
| POST | `/me/preferences` | ✔ | `{ genres[], languages[], seat_position, seat_side, budget_tier }` → 201 |
| GET  | `/shows/:id/seats` | – | `[{ id, row, number, seat_type, price, status }]` |
| POST | `/holds` | ✔ | `{ showId, seatIds[] }` → `{ holdId, expiresAt }` or 409 `{ takenSeatIds }` |
| DELETE | `/holds` | ✔ | `{ showId, seatIds[] }` → 204 |
| POST | `/bookings` | ✔ | `{ showId, seatIds[] }` → `{ bookingId, amount, clientSecret }` |
| POST | `/payments/confirm` | ✔ | `{ bookingId, provider_ref }` → `{ status, ticket }` (idempotent) |
| GET  | `/bookings` | ✔ | history `[{ id, movie, showtime, seats[], status }]` |

### Quick golden-path smoke test

```bash
# get a token without Google
JWT=$(curl -s localhost:4000/api/auth/dev-login -H 'Content-Type: application/json' \
  -d '{"userId":1}' | python -c "import sys,json;print(json.load(sys.stdin)['jwt'])")

curl -s localhost:4000/api/shows/1/seats -H "Authorization: Bearer $JWT" | head
curl -s localhost:4000/api/holds -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d '{"showId":1,"seatIds":[60,61]}'
# then /bookings, then /payments/confirm with the returned provider_ref
```

## Tests

Concurrency suites run against the **real** Docker MySQL/Redis (only real services
prove `SET NX` / `FOR UPDATE` atomicity). Ensure `docker compose up -d` + `npm run migrate`
first, then:

```bash
cd backend
npm test        # node --test: seat-hold race + confirm concurrency/idempotency
```

## Key invariants (everyone reads)

- **Seat availability has no `status` column** — `booked` (row in `booking_seats`) >
  `held` (Redis key `hold:show:{showId}:seat:{seatId}`) > `free`, computed at read time.
- **`booking_seats` UNIQUE(show_id, seat_id)** — final net; double-booking is impossible.
- **`payments.provider_ref` UNIQUE** — makes confirm idempotent.
- Confirm uses `getConnection()` → `SELECT … FOR UPDATE` → `commit`/`rollback`.
- Endpoints return **human-readable** `movie`/`theatre` names, never raw FK ids.

See `docs/DATABASE.md` for the full schema and endpoint→table mapping.

## Frontend (CineAI) — `frontend/`

React + Vite + TypeScript app wired to the backend API (Zustand, React Router,
Tailwind). It talks to `/api/*`, which Vite proxies to the backend on `:4000`
(same-origin, no CORS). Auth uses the backend **dev-login** (no Google keys
needed for the demo).

Run the full stack (three terminals or background the first two):

```bash
docker compose up -d                 # MySQL + Redis (repo root)
cd backend && npm install && npm run migrate && npm run dev   # API on :4000
cd frontend && npm install && npm run dev                     # app on :5173
```

Then open http://localhost:5173 → "Sign in with Google" (dev-login as seed user 1)
→ onboarding (saves preferences) → showcase → pick a show → select seats (real
availability + Redis holds) → checkout → confirm → the ticket appears in History.

Integration notes:
- Seats are tracked by **numeric id**; the seat map renders live `free/held/booked`
  status from `GET /shows/:id/seats` and holds them via `POST /holds` at checkout.
- `POST /bookings` returns `{bookingId, amount, clientSecret}` (no `provider_ref`).
  The **mock** payment ref is deterministic (`mock_pi_{bookingId}`), so the
  frontend's mock-payment step reproduces it to call `/payments/confirm`. When
  Person 4's Stripe lands, the frontend swaps to Stripe.js (real ref) — the
  backend contract is unchanged.
- Added for the frontend: `GET /movies`, `GET /movies/:id` (with shows),
  `GET /shows/:id` (show context). The AI/Maps/Payments UI "slots" remain
  placeholders for those teams.
