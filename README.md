# Team21 — Movie Ticket Booking (Database Layer)

Prodapt hackathon. This repo currently contains **only the database layer**:
schema, seed data, connection setup, and Docker infra. Booking/business logic
comes in later steps.

## Stack

- **MySQL 8** (InnoDB) — source of truth for money & seats
- **Redis 7** — seat holds, cache, rate limiting (ephemeral only)
- **Node.js + Express** (backend, later) with the raw **`mysql2`** driver + pooling (no ORM)
- **`ioredis`** for Redis

## Layout

```
db/
  schema.sql        the full MySQL schema (dropped + recreated on migrate)
  seed.sql          GENERATED demo data (run seed:generate to rebuild)
  generate-seed.js  produces seed.sql deterministically
  pool.js           mysql2 connection pool + query/getConnection helpers
  redis.js          ioredis client
  migrate.js        runs schema.sql then seed.sql (safe to re-run in dev)
docker-compose.yml  MySQL 8 + Redis 7 (infra only)
.env.example        every required env var
```

## Getting started

1. **Copy env file** and adjust if needed:
   ```bash
   cp .env.example .env
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the databases** (MySQL + Redis) in Docker:
   ```bash
   docker compose up -d
   ```
   Wait until both are healthy:
   ```bash
   docker compose ps
   ```

4. **(Optional) regenerate seed data** — already committed, only needed if you
   edit `generate-seed.js`:
   ```bash
   npm run seed:generate
   ```

5. **Run the migration** (creates the DB, applies schema, loads seed):
   ```bash
   npm run migrate
   ```
   You should see a summary like:
   ```
   ✓ migration complete: { movies: 10, theatres: 5, shows: 29, seats: 2900, ... }
   ```

## Verify the seed loaded

Open a MySQL shell in the container:

```bash
docker exec -it team21-mysql mysql -uroot -p"$MYSQL_PASSWORD" moviebooking
```

Then try a few checks:

```sql
SELECT COUNT(*) FROM movies;        -- 10
SELECT COUNT(*) FROM seats;         -- 100 per show
SELECT status, COUNT(*) FROM movies GROUP BY status;

-- The guaranteed "cheapest Friday evening show" for the assistant demo:
SELECT s.id, m.title, t.name, s.start_time, s.base_price
FROM shows s
JOIN movies m ON m.id = s.movie_id
JOIN theatres t ON t.id = s.theatre_id
WHERE DAYOFWEEK(s.start_time) = 6      -- Friday
ORDER BY s.base_price ASC
LIMIT 1;

-- Pre-booked seats show up as taken in a seat map:
SELECT COUNT(*) FROM booking_seats WHERE show_id = 1;   -- 15
```

## Notes for the rest of the team

- **Seat availability has no `status` column.** A seat is `booked` if it appears
  in `booking_seats`, `held` if a Redis key `hold:show:{showId}:seat:{seatId}`
  exists, otherwise `free`. Compute it at read time — never store it.
- **`booking_seats` has `UNIQUE(show_id, seat_id)`** — the final safety net that
  makes double-booking impossible even if Redis + `FOR UPDATE` both failed.
- **`payments.provider_ref` is UNIQUE** — makes `POST /payments/confirm`
  idempotent against duplicate webhooks.
- Use `getConnection()` from `db/pool.js` for the confirm transaction
  (`beginTransaction` → `SELECT ... FOR UPDATE` → `commit`/`rollback`).
