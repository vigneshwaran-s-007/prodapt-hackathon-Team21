// src/repositories/preference.repo.js — user_preferences table access.
// genres/languages are JSON columns; mysql2 returns them already parsed and
// accepts JS arrays on write (we stringify for portability).

const { run, exec } = require('./_db');

async function findByUserId(userId, conn) {
  const rows = await run(
    conn,
    `SELECT user_id, genres, languages, seat_position, seat_side, budget_tier, created_at
       FROM user_preferences WHERE user_id = ?`,
    [userId]
  );
  return rows[0] || null;
}

/** Insert or update the caller's preferences (1:1 with the user). */
async function upsert(userId, prefs, conn) {
  const { genres, languages, seat_position, seat_side, budget_tier } = prefs;
  await exec(
    conn,
    `INSERT INTO user_preferences
       (user_id, genres, languages, seat_position, seat_side, budget_tier)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       genres = VALUES(genres), languages = VALUES(languages),
       seat_position = VALUES(seat_position), seat_side = VALUES(seat_side),
       budget_tier = VALUES(budget_tier)`,
    [userId, JSON.stringify(genres), JSON.stringify(languages), seat_position, seat_side, budget_tier]
  );
  return findByUserId(userId, conn);
}

module.exports = { findByUserId, upsert };
