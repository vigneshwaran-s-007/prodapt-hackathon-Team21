// server/src/repositories/bookingRepository.js — bookings database access layer
const { query } = require('../../db/pool');

/**
 * Fetch confirmed booking history for a user.
 * @param {number} userId
 * @returns {Promise<Array>}
 */
async function getConfirmedHistory(userId) {
  return query(`
    SELECT m.id as movie_id, m.title, m.genre, m.language
    FROM bookings b
    JOIN shows s ON s.id = b.show_id
    JOIN movies m ON m.id = s.movie_id
    WHERE b.user_id = ? AND b.status = 'confirmed'
  `, [userId]);
}

module.exports = {
  getConfirmedHistory
};
