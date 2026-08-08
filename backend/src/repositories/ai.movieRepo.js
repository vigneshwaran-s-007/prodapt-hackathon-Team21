const { query } = require('../../db/pool');

async function getNowShowing() {
  return query("SELECT id, title, genre, language, poster_url, rating FROM movies WHERE status = 'now_showing'");
}

module.exports = { getNowShowing };
