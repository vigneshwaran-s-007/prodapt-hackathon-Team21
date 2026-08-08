# Data Layer Reference — Team21 Movie Booking

**Audience:** frontend and backend developers building on top of the database.
**Status:** the schema, seed data, and connection layer are done and verified.
This document is the single source of truth for the data shape. If something
here disagrees with the code, the code (`backend/db/schema.sql`) wins — tell Person 5.

> **Layout note:** the database layer now lives under `backend/db/`. Run all
> `npm run …` commands from `backend/`. The repositories under `backend/src/repositories`
> are the only code that writes SQL and import the pool via `../../db/pool`.

---

## 1. What exists today

- **MySQL 8.0** (InnoDB) with 9 tables — the source of truth for movies, shows,
  seats, bookings, and payments.
- **Redis 7** — ephemeral only: seat holds, cache, rate limits. Never truth.
- **Seed data** loaded and ready to develop against:
  - **40 movies** (28 `now_showing`, 12 `coming_soon`) across many genres/languages
  - **12 theatres**, all real Chennai venues with `lat`/`lng`
  - **113 shows** spread across today + the next 6 days
  - **11,300 seats** (100 per show: rows A–J × 1–10)
  - **1,695 pre-booked seats** (15 per show) so seat maps look populated
  - **2 demo users** with preferences + confirmed booking history

Run it with `docker compose up -d` then `npm run migrate` (see the root README).

---

## 2. How to connect (backend)

Config is entirely env-driven (`.env`, template in `.env.example`). Two clients:

### `backend/db/pool.js` — MySQL (raw `mysql2`, no ORM)

```js
const { query, getConnection } = require('../../db/pool'); // from src/repositories

// Simple reads/writes — always parameterised:
const movies = await query('SELECT * FROM movies WHERE status = ?', ['now_showing']);

// Transactions (booking confirm uses SELECT ... FOR UPDATE):
const conn = await getConnection();
try {
  await conn.beginTransaction();
  const [rows] = await conn.query(
    'SELECT id FROM seats WHERE show_id = ? AND id IN (?) FOR UPDATE',
    [showId, seatIds]
  );
  // ... verify, insert booking_seats, commit ...
  await conn.commit();
} catch (e) {
  await conn.rollback();
  throw e;
} finally {
  conn.release();
}
```

Notes:
- `DECIMAL` columns come back as **strings** (avoids float drift) — parse when doing math.
- `DATETIME`/`TIMESTAMP` come back as **strings** (`dateStrings: true`) — no timezone surprises.
- The runtime pool does **not** allow multiple statements. Only `migrate.js` does.

### `backend/db/redis.js` — Redis (`ioredis`)

```js
const redis = require('../../db/redis'); // from src/services
// Hold a seat for 5 minutes, one winner only:
const ok = await redis.set(`hold:show:${showId}:seat:${seatId}`, userId, 'NX', 'EX', 300);
```

---

## 3. Schema

Every table is **InnoDB / utf8mb4**. Ids are `BIGINT UNSIGNED AUTO_INCREMENT`.

### Entity relationships

```mermaid
erDiagram
    users ||--o| user_preferences : has
    users ||--o{ bookings : places
    movies ||--o{ shows : "screened as"
    theatres ||--o{ shows : hosts
    shows ||--o{ seats : contains
    shows ||--o{ bookings : "booked for"
    bookings ||--o{ booking_seats : includes
    seats ||--o| booking_seats : "claimed by"
    bookings ||--o{ payments : "paid via"
```

### `users`
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `google_id` | VARCHAR(255) | **UNIQUE** — find-or-create key on OAuth login |
| `email` | VARCHAR(255) | |
| `name` | VARCHAR(255) | |
| `created_at` | TIMESTAMP | defaults to now |

### `user_preferences` (1:1 with users, PK == FK)
| column | type | notes |
|---|---|---|
| `user_id` | BIGINT UNSIGNED PK/FK → users | `ON DELETE CASCADE` |
| `genres` | JSON | array, e.g. `["sci-fi","thriller"]` |
| `languages` | JSON | array, e.g. `["English","Hindi"]` |
| `seat_position` | ENUM(`front`,`middle`,`back`) | default `middle` |
| `seat_side` | ENUM(`aisle`,`center`) | default `center` |
| `budget_tier` | ENUM(`regular`,`premium`,`recliner`) | default `regular` |
| `created_at` | TIMESTAMP | |

> `GET /me/preferences` returns this row or 404 (drives the onboarding show/skip).
> `mysql2` returns `genres`/`languages` as parsed JS arrays and accepts arrays on write.

### `movies`
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `title` | VARCHAR(255) | |
| `synopsis` | TEXT | |
| `genre` | VARCHAR(100) | single genre string |
| `language` | VARCHAR(50) | |
| `runtime` | INT | minutes |
| `rating` | DECIMAL(3,1) | e.g. `8.5`; `NULL` for coming_soon |
| `poster_url` | VARCHAR(512) | placeholder URLs in seed |
| `status` | ENUM(`now_showing`,`coming_soon`) | indexed |

### `theatres`
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `name` | VARCHAR(255) | |
| `location` | VARCHAR(255) | human area, e.g. "T. Nagar, Chennai" |
| `lat` | DECIMAL(9,6) | for Haversine `/theatres/nearby` |
| `lng` | DECIMAL(9,6) | |
| `screens` | INT | |

### `shows`
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `movie_id` | BIGINT UNSIGNED FK → movies | |
| `theatre_id` | BIGINT UNSIGNED FK → theatres | |
| `screen` | VARCHAR(50) | e.g. "Screen 2" |
| `start_time` | DATETIME | |
| `base_price` | DECIMAL(8,2) | |

Indexes: `(movie_id, start_time)`, `(theatre_id)`.

### `seats`  — **no `status` column by design** (see §4)
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `show_id` | BIGINT UNSIGNED FK → shows | |
| `row` | VARCHAR(2) | reserved word — quote as `` `row` `` in SQL |
| `number` | INT | |
| `seat_type` | ENUM(`regular`,`premium`,`recliner`) | A–C regular, D–G premium, H–J recliner |
| `price` | DECIMAL(8,2) | may exceed `base_price` for recliners |

Constraint: **UNIQUE(`show_id`,`row`,`number`)**.

### `bookings`
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `user_id` | BIGINT UNSIGNED FK → users | |
| `show_id` | BIGINT UNSIGNED FK → shows | |
| `status` | ENUM(`pending`,`confirmed`,`failed`) | default `pending` |
| `total_amount` | DECIMAL(10,2) | |
| `created_at` | TIMESTAMP | |

Lifecycle: `pending` (created at checkout) → `confirmed` (payment succeeds) or `failed`.

### `booking_seats`  — **the final anti-double-booking net**
| column | type | notes |
|---|---|---|
| `booking_id` | BIGINT UNSIGNED FK → bookings | part of PK |
| `seat_id` | BIGINT UNSIGNED FK → seats | part of PK |
| `show_id` | BIGINT UNSIGNED FK → shows | denormalised for the unique key |

Constraint: **UNIQUE(`show_id`,`seat_id`)** — makes it physically impossible to
sell the same seat twice, even if Redis holds and the `FOR UPDATE` lock both failed.

### `payments`
| column | type | notes |
|---|---|---|
| `id` | BIGINT UNSIGNED PK | |
| `booking_id` | BIGINT UNSIGNED FK → bookings | |
| `provider` | VARCHAR(50) | `stripe` \| `mock` |
| `provider_ref` | VARCHAR(255) | **UNIQUE** — idempotency key |
| `status` | ENUM(`pending`,`succeeded`,`failed`) | |
| `amount` | DECIMAL(10,2) | |

`provider_ref` UNIQUE makes `POST /payments/confirm` idempotent — a duplicate
webhook with the same ref is a no-op, never a second charge.

---

## 4. Seat availability — computed, never stored

There is intentionally **no `status` column on `seats`**. A seat's status in the
`GET /shows/:id/seats` response (`free` | `held` | `booked`) is derived at read time:

- **`booked`** — a row exists in `booking_seats` for `(show_id, seat_id)`
  (i.e. a confirmed/committed booking). MySQL is the truth for this.
- **`held`** — a Redis key `hold:show:{showId}:seat:{seatId}` exists (someone is
  mid-checkout). Ephemeral, auto-expires in 5 min.
- **`free`** — neither of the above.

**Do not persist seat status.** Compute it by joining `booking_seats` and checking
Redis for each seat when serving the seat map.

---

## 5. Redis key conventions

| purpose | key pattern | command | TTL |
|---|---|---|---|
| Seat hold | `hold:show:{showId}:seat:{seatId}` | `SET … NX EX 300` | 5 min |
| Movie cache | `cache:movies:nowshowing` | `SET … EX 600` | 10 min |
| Recs cache | `cache:recs:{userId}` | `SET … EX 3600` | 1 hr |
| Rate limit | `rate:{userId}:{route}` | `INCR` + `EXPIRE` | per policy |

`NX` = only-if-absent → exactly one winner per seat. Holds are all-or-nothing per
request: if any seat's `SET NX` fails, release the ones you got and return 409 with
the taken seat ids.

---

## 6. Seed data you can build against

Deterministic (regenerate with `npm run seed:generate`). Ids are stable.

- **Demo users:**
  | id | name | google_id | likes | history |
  |---|---|---|---|---|
  | 1 | Aarav Sharma | `demo-google-aarav` | sci-fi, thriller | confirmed bookings on sci-fi/thriller/action shows |
  | 2 | Diya Menon | `demo-google-diya` | comedy, romance | confirmed bookings on comedy/romance/drama shows |
- **Movies:** ids 1–28 are `now_showing` (have shows + ratings); ids 29–40 are
  `coming_soon` (no shows, `rating` NULL).
- **Theatres:** ids 1–12, all real Chennai coordinates — safe to drop straight
  onto Google Maps.
- **Guaranteed demo show:** the **cheapest Friday-evening show** is Nebula Dawn at
  AGS Cinemas, Friday 18:45, **₹99** (every other show is ≥ ₹160). Use it for the
  assistant's "cheapest Friday evening show" flow.
- **Every show** has 100 seats and ~15 already booked, so seat maps are never empty.

> Dates re-anchor to *today* on every generate, so shows always start from the
> current date through the next 6 days.

---

## 7. Endpoint → table mapping (for the backend repos)

The frozen API response shapes use **human-readable names**, not raw FK ids —
so repo queries must JOIN and alias. Never leak `movie_id`/`theatre_id` outward.

| Endpoint | Tables / query hint |
|---|---|
| `GET /movies?status=` | `movies` filtered by `status` |
| `GET /movies/:id` | `movies` + `shows JOIN theatres` → `shows[].theatre` = `theatres.name AS theatre` |
| `GET /recommendations` | `movies` chosen by AIService from `user_preferences` + `bookings` history |
| `GET /theatres/nearby?lat=&lng=` | `theatres`, Haversine on `lat`/`lng`, sort by distance |
| `GET /shows/:id/seats` | `seats` LEFT JOIN `booking_seats` (booked) + Redis check (held) — see §4 |
| `POST /holds` | Redis only (`SET NX EX 300`) — no MySQL write |
| `POST /bookings` | insert `bookings` (`pending`) + `payments` (`pending`) from `createIntent` |
| `POST /payments/confirm` | txn: `SELECT … FOR UPDATE` seats → insert `booking_seats` → `bookings=confirmed` → `payments=succeeded` → DEL Redis holds |
| `GET /bookings` | `bookings JOIN shows JOIN movies` (→ `movie` = `movies.title`, `showtime` = `shows.start_time`) + `booking_seats JOIN seats` (→ `seats[]`) |
| `GET /me/preferences` / `POST /me/preferences` | `user_preferences` (JSON arrays map 1:1) |

**Error shape (agreed):** every endpoint returns errors as
`{ "error": { "code": "...", "message": "..." } }`.

---

## 8. Gotchas checklist

- `row` is a SQL reserved word — always `` `row` `` in queries.
- `DECIMAL` and `DATETIME` come back as **strings** from `mysql2` (by config).
- Seat status is **derived**, not a column (§4).
- Keep money/seat truth in **MySQL**; Redis is disposable.
- `booking_seats.show_id` is denormalised *only* to power the `UNIQUE(show_id, seat_id)`
  safety net — set it on every insert.
- On this dev machine MySQL is exposed on host port **3307** (3306 was taken);
  `.env.example` still documents the standard 3306.
