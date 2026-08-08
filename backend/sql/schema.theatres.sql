-- Theatres table — matches Person 5's canonical schema (subset needed by Person 4).
-- Person 5's DB is the source of truth in the integrated app; this standalone schema
-- exists so `docker compose up` produces a coordinate-compatible table for the slice.
CREATE TABLE IF NOT EXISTS theatres (
  id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name     VARCHAR(255)    NOT NULL,
  location VARCHAR(255)    NOT NULL,
  lat      DECIMAL(9,6)    NOT NULL,
  lng      DECIMAL(9,6)    NOT NULL,
  screens  INT             NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
