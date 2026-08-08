// server/src/repositories/movieRepository.js — movie database access layer
const { query } = require('../../db/pool');

/**
 * Fetch all movies currently showing.
 * @returns {Promise<Array>}
 */
async function getNowShowing() {
  return query(
    "SELECT id, title, genre, language, poster_url, rating FROM movies WHERE status = 'now_showing'"
  );
}

module.exports = {
  getNowShowing
};
