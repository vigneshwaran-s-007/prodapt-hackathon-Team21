// server/src/repositories/userRepository.js — user database access layer
const { query } = require('../../db/pool');

/**
 * Fetch preferences for a given user.
 * @param {number} userId
 * @returns {Promise<Object|null>}
 */
async function getPreferences(userId) {
  const rows = await query(
    "SELECT genres, languages, seat_position, seat_side, budget_tier FROM user_preferences WHERE user_id = ?",
    [userId]
  );
  if (rows && rows.length > 0) {
    const prefs = rows[0];
    // mysql2 parses JSON columns automatically if they are valid JSON arrays.
    if (typeof prefs.genres === 'string') prefs.genres = JSON.parse(prefs.genres);
    if (typeof prefs.languages === 'string') prefs.languages = JSON.parse(prefs.languages);
    return prefs;
  }
  return null;
}

module.exports = {
  getPreferences
};
