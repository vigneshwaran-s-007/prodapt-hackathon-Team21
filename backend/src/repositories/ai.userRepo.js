const { query } = require('../../db/pool');

async function getPreferences(userId) {
  const rows = await query(
    'SELECT genres, languages, seat_position, seat_side, budget_tier FROM user_preferences WHERE user_id = ?',
    [userId]
  );
  if (!rows || rows.length === 0) return null;
  const p = rows[0];
  if (typeof p.genres === 'string') p.genres = JSON.parse(p.genres);
  if (typeof p.languages === 'string') p.languages = JSON.parse(p.languages);
  return p;
}

module.exports = { getPreferences };
