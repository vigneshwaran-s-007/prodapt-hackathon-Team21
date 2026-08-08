const { query } = require('../../db/pool');

async function getConfirmedHistory(userId) {
  return query(`
    SELECT m.id as movie_id, m.title, m.genre, m.language
    FROM bookings b
    JOIN shows s ON s.id = b.show_id
    JOIN movies m ON m.id = s.movie_id
    WHERE b.user_id = ? AND b.status = 'confirmed'
  `, [userId]);
}

module.exports = { getConfirmedHistory };
