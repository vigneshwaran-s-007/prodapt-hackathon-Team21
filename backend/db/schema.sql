-- ============================================================================
-- schema.sql — Movie ticket booking system (Team21)
--
-- Engine: InnoDB on EVERY table (required for transactions + SELECT ... FOR
--         UPDATE row locking used by the booking-confirm path).
-- Charset: utf8mb4 so titles/names in any language are safe.
--
-- Safe to re-run: every table is dropped first (FK checks off during drops).
-- This file is executed by db/migrate.js before seed.sql.
-- ============================================================================

SET NAMES utf8mb4;

-- Drop in any order — FK checks are disabled so drop order does not matter.
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS booking_seats;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS seats;
DROP TABLE IF EXISTS shows;
DROP TABLE IF EXISTS theatres;
DROP TABLE IF EXISTS movies;
DROP TABLE IF EXISTS user_preferences;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
-- users — one row per Google-authenticated person. Minimal PII by design.
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  google_id  VARCHAR(255)    NOT NULL,
  email      VARCHAR(255)    NOT NULL,
  name       VARCHAR(255)    NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_google_id (google_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- user_preferences — one row per user (PK == FK). Drives onboarding + recs.
-- genres / languages are JSON arrays, e.g. ["sci-fi","thriller"] / ["en","hi"].
-- ---------------------------------------------------------------------------
CREATE TABLE user_preferences (
  user_id       BIGINT UNSIGNED NOT NULL,
  genres        JSON            NULL,
  languages     JSON            NULL,
  seat_position ENUM('front','middle','back')        NOT NULL DEFAULT 'middle',
  seat_side     ENUM('aisle','center')               NOT NULL DEFAULT 'center',
  budget_tier   ENUM('regular','premium','recliner') NOT NULL DEFAULT 'regular',
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_prefs_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- movies — the catalogue. status splits the showcase into now/coming.
-- ---------------------------------------------------------------------------
CREATE TABLE movies (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title      VARCHAR(255)    NOT NULL,
  synopsis   TEXT            NULL,
  genre      VARCHAR(100)    NULL,
  language   VARCHAR(50)     NULL,
  runtime    INT             NULL,             -- minutes
  rating     DECIMAL(3,1)    NULL,             -- e.g. 8.5
  poster_url VARCHAR(512)    NULL,
  status     ENUM('now_showing','coming_soon') NOT NULL DEFAULT 'now_showing',
  PRIMARY KEY (id),
  KEY idx_movies_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- theatres — physical venues. lat/lng feed the Haversine "nearby" ranking.
-- DECIMAL(9,6) gives ~11cm precision, plenty for city-scale distance.
-- ---------------------------------------------------------------------------
CREATE TABLE theatres (
  id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name     VARCHAR(255)    NOT NULL,
  location VARCHAR(255)    NULL,
  lat      DECIMAL(9,6)    NOT NULL,
  lng      DECIMAL(9,6)    NOT NULL,
  screens  INT             NOT NULL DEFAULT 1,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- shows — a movie playing on a screen at a theatre at a time.
-- ---------------------------------------------------------------------------
CREATE TABLE shows (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  movie_id   BIGINT UNSIGNED NOT NULL,
  theatre_id BIGINT UNSIGNED NOT NULL,
  screen     VARCHAR(50)     NOT NULL,
  start_time DATETIME        NOT NULL,
  base_price DECIMAL(8,2)    NOT NULL,
  PRIMARY KEY (id),
  KEY idx_shows_movie_start (movie_id, start_time),   -- required by spec
  KEY idx_shows_theatre (theatre_id),
  CONSTRAINT fk_shows_movie
    FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  CONSTRAINT fk_shows_theatre
    FOREIGN KEY (theatre_id) REFERENCES theatres(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- seats — one physical seat per show. Price can differ from show.base_price
-- (recliners cost more). NOTE: intentionally NO status column — availability
-- is derived at read time from booking_seats (booked) + Redis holds (held).
-- MySQL stays the source of truth for "booked".
-- ---------------------------------------------------------------------------
CREATE TABLE seats (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  show_id    BIGINT UNSIGNED NOT NULL,
  `row`      VARCHAR(2)      NOT NULL,           -- "row" is a reserved word
  number     INT             NOT NULL,
  seat_type  ENUM('regular','premium','recliner') NOT NULL DEFAULT 'regular',
  price      DECIMAL(8,2)    NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_seats_show_row_number (show_id, `row`, number),
  KEY idx_seats_show (show_id),
  CONSTRAINT fk_seats_show
    FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- bookings — a purchase attempt. pending -> confirmed | failed.
-- ---------------------------------------------------------------------------
CREATE TABLE bookings (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      BIGINT UNSIGNED NOT NULL,
  show_id      BIGINT UNSIGNED NOT NULL,
  status       ENUM('pending','confirmed','failed') NOT NULL DEFAULT 'pending',
  total_amount DECIMAL(10,2)   NOT NULL,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_bookings_user (user_id),
  KEY idx_bookings_show (show_id),
  CONSTRAINT fk_bookings_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bookings_show
    FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- booking_seats — which seats a booking claimed. THE final safety net:
-- UNIQUE(show_id, seat_id) makes double-booking a seat impossible, even if
-- Redis holds and the FOR UPDATE lock both failed. show_id is denormalised
-- onto this row purely so the UNIQUE constraint can enforce it.
-- ---------------------------------------------------------------------------
CREATE TABLE booking_seats (
  booking_id BIGINT UNSIGNED NOT NULL,
  seat_id    BIGINT UNSIGNED NOT NULL,
  show_id    BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (booking_id, seat_id),
  UNIQUE KEY uq_show_seat (show_id, seat_id),
  KEY idx_booking_seats_seat (seat_id),
  KEY idx_booking_seats_show (show_id),
  CONSTRAINT fk_bs_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_bs_seat
    FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE CASCADE,
  CONSTRAINT fk_bs_show
    FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- payments — one row per payment intent. provider_ref UNIQUE makes the
-- confirm endpoint idempotent: a duplicate webhook with the same ref is a
-- no-op instead of a second charge.
-- ---------------------------------------------------------------------------
CREATE TABLE payments (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id   BIGINT UNSIGNED NOT NULL,
  provider     VARCHAR(50)     NOT NULL,          -- 'stripe' | 'mock'
  provider_ref VARCHAR(255)    NOT NULL,
  status       ENUM('pending','succeeded','failed') NOT NULL DEFAULT 'pending',
  amount       DECIMAL(10,2)   NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_provider_ref (provider_ref),
  KEY idx_payments_booking (booking_id),
  CONSTRAINT fk_payments_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
