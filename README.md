# 🎬 CineAI — AI-Powered Movie Ticket Booking Platform

> A full-stack, production-shaped movie booking system with **race-condition-proof seat reservation**, **real Stripe payments**, **AI natural-language booking**, and **AI-generated movie posters**.
>
> Built for the Prodapt Hackathon — **Team 21**.

<p align="center">
  <img alt="Node" src="https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white">
  <img alt="MySQL" src="https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white">
  <img alt="Stripe" src="https://img.shields.io/badge/Stripe-Live_Test-635BFF?logo=stripe&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white">
</p>

---

## 📖 Table of Contents

| Section | What's inside |
|---|---|
| [Overview](#-overview) | What the product does |
| [Architecture](#-architecture) | System diagram + request flow |
| [The Concurrency Problem](#-the-concurrency-problem-the-core-of-this-project) | Triple-layer double-booking defense |
| [Data Model](#-data-model) | ER diagram + table reference |
| [Booking Flow](#-booking-flow-end-to-end) | Sequence diagram |
| [AI Layer](#-ai-layer) | Intent parsing, seat suggestion, posters |
| [Payments](#-payments) | Stripe adapter pattern |
| [Tech Stack](#-tech-stack) | Every dependency and why |
| [Project Structure](#-project-structure) | Annotated file tree |
| [Getting Started](#-getting-started) | Run it in 5 commands |
| [Environment Variables](#-environment-variables) | Full config reference |
| [API Reference](#-api-reference) | All 16 endpoints |
| [Testing](#-testing) | Concurrency test suites |

---

## 🎯 Overview

CineAI is a complete movie-ticket booking platform. A user signs in with Google, states their preferences, browses AI-illustrated movies, picks seats on a live seat map, and pays with a real Stripe card — while the system guarantees that **no two people can ever buy the same seat**.

### Feature Highlights

| Feature | Description |
|---|---|
| 🔐 **Google OAuth** | Popup sign-in via `postMessage` handshake (COOP-safe), JWT + refresh tokens |
| 🎟️ **Live Seat Map** | Real-time `free` / `held` / `booked` status across 100 seats per show |
| 🔒 **Atomic Seat Holds** | Redis Lua script — all-or-nothing multi-seat reservation, 5-minute TTL |
| 💳 **Real Stripe Payments** | Stripe Elements + PaymentIntents, idempotent confirmation |
| 🤖 **AI Command Bar** | Natural language → booking action ("cheapest Friday evening show") |
| 🪄 **AI Seat Assistant** | Scores every free seat against your preferences, picks contiguous blocks |
| 🖼️ **AI Movie Posters** | Unique poster per film, generated from its genre + synopsis |
| 📍 **Theatre Discovery** | Haversine-distance nearby theatre ranking |
| 🎫 **Booking History** | Full ticket history with seats, showtime, and status |

---

## 🏗 Architecture

```mermaid
graph TB
    subgraph Client["🖥️ Browser — localhost:5173"]
        UI["React 19 + TypeScript<br/>Vite · Tailwind · Zustand"]
        Stripe["Stripe Elements<br/>(card data never touches our servers)"]
    end

    subgraph Server["⚙️ Node.js API — localhost:4000"]
        direction TB
        Routes["Express Routes /api/*"]
        Auth["Passport + JWT<br/>middleware"]
        Svc["Service Layer<br/>booking · seatHold · ai · actionResolver"]
        Adapters["Adapters<br/>PaymentProvider · AIService · Cache"]
    end

    subgraph Data["💾 Data Layer — Docker"]
        MySQL[("MySQL 8<br/>source of truth<br/>money + seats")]
        Redis[("Redis 7<br/>ephemeral<br/>holds + cache")]
    end

    subgraph External["🌐 External Services"]
        StripeAPI["Stripe API"]
        Groq["Groq / Anthropic<br/>LLM intent parsing"]
        Poll["Pollinations.ai<br/>poster generation"]
        Google["Google OAuth"]
    end

    UI -->|"/api/* (Vite proxy — no CORS)"| Routes
    Stripe -.->|"card tokenization"| StripeAPI
    Routes --> Auth --> Svc --> Adapters
    Svc --> MySQL
    Svc --> Redis
    Adapters --> StripeAPI
    Adapters --> Groq
    Auth --> Google
    UI -.->|"poster URLs"| Poll

    classDef client fill:#1e3a5f,stroke:#4a90d9,color:#fff
    classDef server fill:#2d5016,stroke:#7cb342,color:#fff
    classDef data fill:#5c2e00,stroke:#ff9800,color:#fff
    classDef ext fill:#4a148c,stroke:#ba68c8,color:#fff
    class UI,Stripe client
    class Routes,Auth,Svc,Adapters server
    class MySQL,Redis data
    class StripeAPI,Groq,Poll,Google ext
```

### Design Principles

- **MySQL is the only source of truth** for money and seat ownership. Redis holds nothing that can't be lost.
- **No ORM.** Raw `mysql2` with pooling — explicit `SELECT … FOR UPDATE` control is required for the concurrency guarantees.
- **Everything external is an adapter.** Payments, AI, and cache sit behind interfaces, so Stripe↔Mock and Groq↔Anthropic↔Mock swap via one env var with zero call-site changes.
- **Same-origin frontend.** Vite proxies `/api/*` to `:4000`, so there is no CORS and no token in any URL.

---

## 🔒 The Concurrency Problem (The Core of This Project)

**The hardest problem in ticket booking:** two users click the same seat at the same millisecond. Only one may win — and the loser must find out *immediately*, not after paying.

This system defends with **three independent layers**. Even if two fail, the third makes double-booking physically impossible.

```mermaid
flowchart TD
    A["👥 Two users select seat D5 simultaneously"] --> B

    subgraph L1["🛡️ Layer 1 — Redis Atomic Hold"]
        B["Lua script: check ALL seats,<br/>then SET ALL — one atomic operation"]
        B --> C{"Any seat<br/>already held<br/>by someone else?"}
        C -->|Yes| D["❌ 409 SEATS_HELD<br/>{ takenSeatIds }"]
        C -->|No| E["✅ Hold all seats · TTL 5 min"]
    end

    E --> F

    subgraph L2["🛡️ Layer 2 — MySQL Transaction"]
        F["BEGIN TRANSACTION"]
        F --> G["SELECT … FOR UPDATE<br/>row-level lock on seats"]
        G --> H{"Already in<br/>booking_seats?"}
        H -->|Yes| I["❌ ROLLBACK · 409 SEATS_TAKEN"]
        H -->|No| J["INSERT booking_seats"]
    end

    J --> K

    subgraph L3["🛡️ Layer 3 — Database Constraint"]
        K{"UNIQUE(show_id, seat_id)"}
        K -->|Violated| L["❌ ER_DUP_ENTRY → ROLLBACK<br/>mark payment failed"]
        K -->|OK| M["✅ COMMIT — ticket issued"]
    end

    style D fill:#7f1d1d,stroke:#ef4444,color:#fff
    style I fill:#7f1d1d,stroke:#ef4444,color:#fff
    style L fill:#7f1d1d,stroke:#ef4444,color:#fff
    style M fill:#14532d,stroke:#22c55e,color:#fff
    style E fill:#14532d,stroke:#22c55e,color:#fff
```

### Why each layer exists

| Layer | Mechanism | Protects against |
|---|---|---|
| **1. Redis Lua** | Single atomic script does check-all-then-set-all | App-level interleaving. A naive `SET NX` loop could leave *partial* holds — user A gets seat 1, user B gets seat 2, both fail. Lua cannot interleave. |
| **2. MySQL `FOR UPDATE`** | Row locks inside a transaction | A hold expiring mid-checkout, or a client that skipped the hold step entirely. |
| **3. `UNIQUE(show_id, seat_id)`** | Database constraint on `booking_seats` | Everything else. Even with a bug in layers 1–2, the DB physically rejects the second insert. |

### Key Invariant: seats have no `status` column

Seat availability is **computed at read time**, never stored:

```
booked  →  row exists in booking_seats          (permanent, MySQL)
held    →  Redis key hold:show:{id}:seat:{id}   (ephemeral, 5-min TTL)
free    →  neither
```

This means an expired hold self-heals with zero cleanup jobs — the Redis key simply vanishes and the seat is free again.

### Re-entrant holds

The hold script is **owner-aware**: re-holding a seat *you already hold* refreshes its TTL instead of conflicting. Only a *different* user's hold produces a 409. Without this, clicking "Checkout" twice would make you conflict with yourself.

### Idempotent payment confirmation

`payments.provider_ref` is `UNIQUE`. Confirming the same Stripe PaymentIntent twice returns the **same ticket** rather than double-charging or erroring — safe against network retries and double-clicks.

---

## 🗄 Data Model

```mermaid
erDiagram
    users ||--o| user_preferences : "has"
    users ||--o{ bookings : "makes"
    movies ||--o{ shows : "screened as"
    theatres ||--o{ shows : "hosts"
    shows ||--o{ seats : "has 100"
    shows ||--o{ bookings : "for"
    bookings ||--|{ booking_seats : "claims"
    seats ||--o| booking_seats : "claimed by"
    bookings ||--|| payments : "paid via"

    users {
        int id PK
        string google_id UK
        string email UK
        string name
    }
    user_preferences {
        int user_id PK_FK
        json genres
        json languages
        enum seat_position "front|middle|back"
        enum seat_side "aisle|center"
        enum budget_tier "regular|premium|recliner"
    }
    movies {
        int id PK
        string title
        text synopsis
        string genre
        string language
        int runtime
        decimal rating
        string poster_url "AI-generated"
        enum status "now_showing|coming_soon"
    }
    theatres {
        int id PK
        string name
        string location
        decimal lat
        decimal lng
        int screens
    }
    shows {
        int id PK
        int movie_id FK
        int theatre_id FK
        string screen
        datetime start_time
        decimal base_price
    }
    seats {
        int id PK
        int show_id FK
        char row "A-J"
        int number "1-10"
        enum seat_type "regular|premium|recliner"
        decimal price
    }
    bookings {
        int id PK
        int user_id FK
        int show_id FK
        enum status "pending|confirmed|failed"
        decimal total_amount
    }
    booking_seats {
        int booking_id FK
        int seat_id FK
        int show_id FK
    }
    payments {
        int id PK
        int booking_id FK
        string provider "mock|stripe"
        string provider_ref UK "idempotency key"
        enum status "pending|succeeded|failed"
        decimal amount
    }
```

### Seat Layout & Pricing

Every show gets a **10 × 10 grid** (rows A–J, seats 1–10) priced off the show's `base_price`:

| Rows | Tier | Multiplier | Position |
|:---:|---|:---:|---|
| **A B C** | 🟦 Regular | `1.0×` | Front |
| **D E F G** | 🟪 Premium | `1.6×` | Middle |
| **H I J** | 🟨 Recliner | `2.4×` | Back |

### Seeded Demo Data

Regenerate deterministically with `npm run seed:generate` (showtimes always re-anchor to the next 7 days):

| Entity | Count |
|---|---:|
| Movies (28 now showing · 12 coming soon) | 40 |
| Theatres (real Chennai locations) | 12 |
| Shows | 113 |
| Seats | 11,300 |
| Pre-booked demo seats | 1,695 |
| Demo users | 2 |

> A **guaranteed cheapest Friday-evening show** (₹99, well below every other show) is seeded so the AI assistant's flagship demo query has one unambiguous winner.

---

## 🎫 Booking Flow (End to End)

```mermaid
sequenceDiagram
    autonumber
    actor U as 👤 User
    participant FE as React App
    participant API as Express API
    participant R as Redis
    participant DB as MySQL
    participant S as Stripe

    U->>FE: Select seats D5, D6
    FE->>API: POST /api/holds { showId, seatIds }
    API->>R: Lua: atomically hold all seats (TTL 5m)
    alt Seat held by another user
        R-->>API: taken keys
        API-->>FE: 409 { takenSeatIds }
        FE-->>U: "Just taken — pick different seats"
    else All free
        R-->>API: OK
        API-->>FE: 201 { holdId, expiresAt }

        FE->>API: POST /api/bookings
        API->>R: verify caller owns ALL holds
        API->>DB: INSERT booking (pending)
        API->>S: create PaymentIntent (amount × 100 paise)
        S-->>API: { client_secret, pi_id }
        API->>R: park seatIds @ booking:pending:{id} (15m)
        API-->>FE: 201 { bookingId, amount, clientSecret }

        FE->>S: Stripe Elements — confirm card
        S-->>FE: PaymentIntent succeeded
        FE->>API: POST /api/payments/confirm { bookingId, provider_ref }

        rect rgb(30, 60, 30)
        note over API,DB: 🔒 CRITICAL SECTION — one transaction
        API->>DB: BEGIN
        API->>DB: SELECT seats FOR UPDATE
        API->>DB: verify none in booking_seats
        API->>DB: INSERT booking_seats (UNIQUE guard)
        API->>DB: booking → confirmed · payment → succeeded
        API->>DB: COMMIT
        end

        API->>R: clear holds + pending marker
        API-->>FE: 200 { status, ticket }
        FE-->>U: 🎟️ Ticket issued
    end
```

**Why seats are parked in Redis:** the frozen `/payments/confirm` contract only carries `{ bookingId, provider_ref }` — it does not resend seat IDs. So the chosen seats are stashed at `booking:pending:{bookingId}` (15-min TTL) at booking time and read back at confirm. This keeps `booking_seats` holding **confirmed seats only**, which is exactly what makes the "booked" definition correct.

---

## 🤖 AI Layer

Three AI-powered features, each degrading gracefully to a deterministic mock if the provider is unavailable — **the demo never breaks**.

```mermaid
flowchart LR
    A["💬 'cheapest friday evening show'"] --> B["AIService.parseIntent"]
    B --> C{"AI_PROVIDER"}
    C -->|groq| D["Groq · llama-3.3-70b"]
    C -->|haiku| E["Anthropic · Claude Haiku"]
    C -->|mock| F["Keyword matcher"]
    D & E -.->|"API error"| F
    D & E & F --> G["{ intent, params }"]
    G --> H["ActionResolver"]
    H --> I["Query shows/seats<br/>score & rank"]
    I --> J["{ action, showId, suggestedSeatIds }"]
    J --> K["🎯 Frontend navigates<br/>+ auto-selects seats"]

    style D fill:#1e3a5f,stroke:#4a90d9,color:#fff
    style E fill:#4a148c,stroke:#ba68c8,color:#fff
    style F fill:#5c2e00,stroke:#ff9800,color:#fff
    style K fill:#14532d,stroke:#22c55e,color:#fff
```

### 1. Natural-Language Command Bar (`Ctrl + K`)

Free-text booking intent, resolved to a concrete navigation action:

| You type | Intent | Result |
|---|---|---|
| "Cheapest Friday evening show" | `navigate_to_seatmap` | Jumps to the ₹99 Friday show |
| "2 recliner seats tonight" | `navigate_to_seatmap` | Opens seat map with **2 recliners pre-selected** |
| "Show me sci-fi movies" | `filter_showcase` | Filters catalogue to sci-fi |
| "Theatres near me" | `suggest_theatre` | Opens ranked nearby-theatre map |

The system prompt carries explicit **routing rules** — critically, *never return `filter_showcase` without a genre*, which otherwise produced a silent no-op navigation.

### 2. AI Seat Assistant

Scores every genuinely-free seat (excluding both booked rows and live Redis holds) against your saved preferences:

```
score = 100
      + 50  seat_type matches your budget tier
      + 30  row position matches (front / middle / back)
      + 20  aisle-vs-centre matches
      + 10  dead-centre seat (numbers 5–6)
```

For multi-seat requests it finds the **highest-scoring contiguous block in a single row** — so a group is never split up.

### 3. AI-Generated Movie Posters

Every movie gets a bespoke poster generated from its own genre and synopsis, via [Pollinations.ai](https://pollinations.ai):

```
https://image.pollinations.ai/prompt/
  Cinematic {genre} movie poster art, high quality, no text: {synopsis}
  ?width=300&height=450&nologo=true&seed={movieId}
```

Seeding by movie ID makes each poster **deterministic and cacheable** — it won't reshuffle on every page load.

---

## 💳 Payments

Payments sit behind a frozen adapter interface, so the provider is a one-line env change:

```js
PaymentProvider {
  createIntent(amount, bookingId) -> { clientSecret, providerRef }
}
```

| Provider | `PAYMENT_PROVIDER` | Behaviour |
|---|---|---|
| **Stripe** | `stripe` | Real PaymentIntents in INR. Card data goes browser → Stripe directly; we only ever store the `pi_…` reference. |
| **Mock** | `mock` | Deterministic `mock_pi_{bookingId}` — fully offline demo path. |

The container **auto-falls back to mock** if `PAYMENT_PROVIDER=stripe` but no secret key is present, so a missing key degrades instead of crashing.

> 💡 Stripe amounts are integers in the smallest currency unit — `Math.round(amount * 100)` paise. Sending rupees directly triggers Stripe's minimum-amount error.

**Test card:** `4242 4242 4242 4242` · any future expiry · any CVC.

---

## 🛠 Tech Stack

### Backend

| Package | Why |
|---|---|
| **express** | HTTP routing |
| **mysql2** | Raw driver + connection pooling — needed for explicit `FOR UPDATE` control |
| **ioredis** | Redis client with Lua `eval` and pipelining |
| **passport** · **passport-google-oauth20** | Google OAuth 2.0 |
| **jsonwebtoken** | Access + refresh tokens |
| **zod** | Request validation at the boundary |
| **stripe** | PaymentIntents |
| **@anthropic-ai/sdk** | Claude Haiku intent parsing |
| **uuid** | Hold identifiers |

### Frontend

| Package | Why |
|---|---|
| **react 19** · **react-router-dom 7** | UI + routing |
| **typescript 5.7** · **vite 6** | Types + dev server with API proxy |
| **tailwindcss 4** | Styling |
| **zustand** | Global booking state (selected seats, active show) |
| **@stripe/react-stripe-js** | Stripe Elements card form |
| **lucide-react** | Icons |

### Infrastructure

**MySQL 8** (InnoDB, row-level locking) · **Redis 7** (holds, cache) · **Docker Compose** (both, health-checked)

---

## 📂 Project Structure

```
movie-booking/
├── docker-compose.yml          # MySQL 8 + Redis 7, health-checked
├── .env                        # ⚠️ gitignored — all secrets live here
├── .env.example                # template with every required var
│
├── backend/
│   ├── db/
│   │   ├── schema.sql          # 9 tables, dropped + recreated on migrate
│   │   ├── seed.sql            # GENERATED — never hand-edit
│   │   ├── generate-seed.js    # deterministic seed builder (+ AI poster URLs)
│   │   ├── migrate.js          # schema.sql → seed.sql, safe to re-run
│   │   ├── pool.js             # mysql2 pool + getConnection() for transactions
│   │   └── redis.js            # ioredis client
│   ├── src/
│   │   ├── adapters/           # PaymentProvider (Mock | Stripe)
│   │   ├── config/             # env, passport strategy
│   │   ├── controllers/        # thin HTTP handlers
│   │   ├── middleware/         # auth, validation, error shaping
│   │   ├── repositories/       # all SQL lives here
│   │   ├── services/           # booking · seatHold · ai · actionResolver
│   │   ├── validation/         # zod schemas
│   │   ├── container.js        # composition root — picks providers
│   │   ├── app.js              # express app (no listen — importable by tests)
│   │   └── server.js           # process entrypoint
│   └── test/
│       ├── seatHold.test.js    # concurrent hold race
│       └── confirm.test.js     # concurrent confirm + idempotency
│
├── frontend/
│   ├── vite.config.ts          # /api → :4000 proxy (same-origin, no CORS)
│   └── src/
│       ├── pages/              # Login · Onboarding · Showcase · MovieDetail
│       │                       # SeatMap · History
│       ├── components/
│       │   ├── CommandBar.tsx          # Ctrl+K AI bar + quick-ask chips
│       │   ├── AssistantSeatButton.tsx # AI seat picker
│       │   ├── CheckoutModal.tsx       # scrollable checkout panel
│       │   ├── PaymentForm.tsx         # Stripe Elements
│       │   └── TheatreMap.tsx          # nearby theatres
│       ├── store/              # zustand booking store
│       └── lib/api.ts          # single API gateway + token refresh
│
└── docs/DATABASE.md            # full schema + endpoint→table mapping
```

---

## 🚀 Getting Started

### Prerequisites

Node.js 20+ · Docker Desktop · npm

### Setup

```bash
# 1 — Configure environment (repo root; shared by docker-compose AND backend)
cp .env.example .env
#    then fill in: STRIPE_SECRET_KEY, GROQ_API_KEY, GOOGLE_CLIENT_ID/SECRET

# 2 — Start MySQL + Redis
docker compose up -d
docker compose ps                     # wait until both are 'healthy'

# 3 — Backend: install, build schema + seed, run
cd backend
npm install
npm run seed:generate                 # regenerate seed.sql (AI poster URLs)
npm run migrate                       # create DB → schema → seed
npm run dev                           # 🚀 API on http://localhost:4000

# 4 — Frontend (new terminal)
cd frontend
npm install
npm run dev                           # 🎬 App on http://localhost:5173
```

A successful migrate prints:

```
✓ migration complete: { movies: 40, theatres: 12, shows: 113,
                        seats: 11300, bookings: 113, booking_seats: 1695, users: 2 }
```

### Demo Walkthrough

1. Open **http://localhost:5173**
2. **Sign in with Google** — or use dev-login (no Google keys needed)
3. **Onboarding** — pick genres, languages, seat preferences
4. Press **`Ctrl + K`** → tap *"2 recliner seats tonight"* → watch the AI select seats for you
5. **Checkout** → pay with `4242 4242 4242 4242`
6. See the ticket in **History**

### Google OAuth Setup

Add this **Authorized redirect URI** in [Google Cloud Console](https://console.cloud.google.com) → *Credentials* → your OAuth 2.0 Client:

```
http://localhost:5173/api/auth/google/callback
```

> Port **5173**, not 4000 — the popup opens the Vite-proxied URL so the callback returns same-origin, which is what lets the `postMessage` handshake work under Cross-Origin-Opener-Policy.

---

## ⚙️ Environment Variables

### Root `.env` (backend + docker-compose)

| Variable | Example | Purpose |
|---|---|---|
| `MYSQL_HOST` · `MYSQL_PORT` | `127.0.0.1` · `3306` | DB connection (use `3307` if 3306 is taken) |
| `MYSQL_USER` · `MYSQL_PASSWORD` | `root` · `…` | DB credentials |
| `MYSQL_DATABASE` | `moviebooking` | Schema name |
| `MYSQL_POOL_SIZE` | `10` | Connection pool size |
| `REDIS_HOST` · `REDIS_PORT` | `127.0.0.1` · `6379` | Redis connection |
| `NODE_ENV` | `development` | Gates dev-login endpoint |
| `PORT` | `4000` | API port |
| `FRONTEND_URL` | `http://localhost:5173` | CORS origin + OAuth `postMessage` target |
| `JWT_SECRET` · `JWT_REFRESH_SECRET` | `…` | Token signing |
| `GOOGLE_CLIENT_ID` · `GOOGLE_CLIENT_SECRET` | `…` | OAuth credentials |
| `GOOGLE_CALLBACK_URL` | `http://localhost:5173/api/auth/google/callback` | Must match Google Console |
| `PAYMENT_PROVIDER` | `stripe` \| `mock` | Payment adapter |
| `STRIPE_SECRET_KEY` | `sk_test_…` | Stripe secret |
| `AI_PROVIDER` | `groq` \| `haiku` \| `mock` | AI adapter |
| `GROQ_API_KEY` · `GROQ_MODEL` | `gsk_…` · `llama-3.3-70b-versatile` | Groq config |
| `ANTHROPIC_API_KEY` | `sk-ant-…` | Claude config |
| `CACHE_PROVIDER` | `mock` \| `redis` | Cache adapter |

### `frontend/.env`

| Variable | Example | Purpose |
|---|---|---|
| `VITE_PAYMENT_MODE` | `stripe` \| `mock` | Renders Stripe Elements or the mock button |
| `VITE_STRIPE_PK` | `pk_test_…` | Stripe **publishable** key (safe in client) |
| `VITE_DEMO_LATLNG` | `13.0827,80.2707` | Fallback location for theatre ranking |
| `VITE_GOOGLE_MAPS_API_KEY` | *(optional)* | Without it, the map degrades to a ranked list |

> 🔐 **`.env` is gitignored.** Never commit real keys — `.env.example` documents the shape with placeholders.

---

## 📡 API Reference

Base URL `http://localhost:4000/api` · All errors: `{ error: { code, message } }`

### Auth

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `GET` | `/auth/google` | – | Start Google OAuth |
| `GET` | `/auth/google/callback` | – | Returns HTML that `postMessage`s `{ jwt, refreshToken, isNewUser }` to the opener |
| `POST` | `/auth/refresh` | – | `{ refreshToken }` → `{ jwt }` |
| `POST` | `/auth/dev-login` | – | **Dev only** — `{ userId }` → tokens (blocked in production) |

### User

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `GET` | `/me/preferences` | ✔ | Preferences, or `404` (which drives onboarding) |
| `POST` | `/me/preferences` | ✔ | Upsert `{ genres[], languages[], seat_position, seat_side, budget_tier }` |

### Catalogue

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `GET` | `/movies?status=now_showing` | – | Movie list with AI posters |
| `GET` | `/movies/:id` | – | Movie detail + upcoming shows |
| `GET` | `/shows/:id` | – | Show context (movie, theatre, screen, time) |
| `GET` | `/shows/:id/seats` | – | All 100 seats with live `free`/`held`/`booked` |
| `GET` | `/theatres/nearby?lat=&lng=` | – | Haversine-ranked theatres |

### Booking

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `POST` | `/holds` | ✔ | `{ showId, seatIds[] }` → `{ holdId, expiresAt }` · `409 { takenSeatIds }` |
| `DELETE` | `/holds` | ✔ | Release **your own** holds → `204` |
| `POST` | `/bookings` | ✔ | `{ showId, seatIds[] }` → `{ bookingId, amount, clientSecret }` |
| `POST` | `/payments/confirm` | ✔ | `{ bookingId, provider_ref }` → `{ status, ticket }` · **idempotent** |
| `GET` | `/bookings` | ✔ | Booking history |

### AI

| Method | Endpoint | Auth | Description |
|---|---|:---:|---|
| `POST` | `/ai/intent` | optional | `{ message, context }` → `{ intent, params, directive }` |
| `GET` | `/recommendations` | ✔ | Personalised movie IDs |

### Smoke Test

```bash
# Token without Google
JWT=$(curl -s localhost:4000/api/auth/dev-login \
  -H 'Content-Type: application/json' -d '{"userId":1}' | jq -r .jwt)

# Hold → Book → Confirm
curl -s localhost:4000/api/holds -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d '{"showId":1,"seatIds":[60,61]}'

curl -s localhost:4000/api/bookings -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d '{"showId":1,"seatIds":[60,61]}'

# AI intent
curl -s localhost:4000/api/ai/intent -H 'Content-Type: application/json' \
  -d '{"message":"2 recliner seats tonight","context":{}}'
```

---

## 🧪 Testing

Concurrency suites run against **real** Docker MySQL + Redis — only real services prove that Lua atomicity and `SELECT … FOR UPDATE` actually hold.

```bash
docker compose up -d
cd backend && npm run migrate
npm test
```

| Suite | What it proves |
|---|---|
| `seatHold.test.js` | N clients race for the same seats → exactly one wins; no partial holds |
| `confirm.test.js` | Concurrent confirms of one booking → one ticket, not two; repeat confirms are idempotent |

---

## 🎓 Engineering Highlights

<table>
<tr><td width="50%" valign="top">

**🔐 Correctness**
- Triple-layer double-booking defense
- Idempotent payment confirmation
- Computed seat status — expired holds self-heal
- Re-entrant holds (no self-conflict)

</td><td width="50%" valign="top">

**🏛 Architecture**
- Adapter pattern for every external service
- Composition root — swap providers via env
- Repository layer — all SQL in one place
- `app.js` / `server.js` split for testability

</td></tr>
<tr><td valign="top">

**🛡 Security**
- Card data never touches our servers
- `.env` gitignored; publishable keys only in client
- Dev-login hard-blocked in production
- Zod validation at every boundary
- Origin-checked OAuth `postMessage`

</td><td valign="top">

**✨ Resilience**
- AI degrades to deterministic mock
- Stripe degrades to mock without a key
- Maps degrade to a ranked list
- Deterministic seed — demo never drifts

</td></tr>
</table>

---

## 👥 Team 21 — Prodapt Hackathon

Built across parallel workstreams — database, backend core, frontend, and integrations (payments · AI · maps) — meeting at a frozen API contract.

---

<p align="center"><sub>🎬 <b>CineAI</b> — because picking seats should be as good as the movie.</sub></p>
