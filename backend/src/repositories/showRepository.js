// server/src/repositories/showRepository.js — show database access layer
const { query } = require('../../db/pool');

/**
 * Find the cheapest show scheduled for Friday evening (from seed).
 * @returns {Promise<Object|null>}
 */
async function getCheapestFridayEveningShow() {
  const sql = `
    SELECT s.id
    FROM shows s
    JOIN movies m ON m.id = s.movie_id
    JOIN theatres t ON t.id = s.theatre_id
    WHERE DAYOFWEEK(s.start_time) = 6      -- Friday
    ORDER BY s.base_price ASC
    LIMIT 1
  `;
  const rows = await query(sql);
  return rows[0] || null;
}

/**
 * Find a single show ID based on search criteria.
 */
async function findShowByCriteria(movieTitle, targetDate, timePref, optimize) {
  let whereClauses = [];
  let queryParams = [];

  if (movieTitle) {
    whereClauses.push("m.title LIKE ?");
    queryParams.push(`%${movieTitle}%`);
  }
  if (targetDate) {
    whereClauses.push("DATE(s.start_time) = ?");
    queryParams.push(targetDate);
  }
  if (timePref) {
    if (timePref === 'morning') {
      whereClauses.push("TIME(s.start_time) BETWEEN '06:00:00' AND '12:00:00'");
    } else if (timePref === 'afternoon') {
      whereClauses.push("TIME(s.start_time) BETWEEN '12:00:00' AND '17:00:00'");
    } else if (timePref === 'evening') {
      whereClauses.push("TIME(s.start_time) BETWEEN '17:00:00' AND '20:00:00'");
    } else if (timePref === 'night') {
      whereClauses.push("TIME(s.start_time) BETWEEN '20:00:00' AND '23:59:59'");
    }
  }

  let baseQuery = `
    SELECT s.id, s.start_time, s.base_price
    FROM shows s
    JOIN movies m ON m.id = s.movie_id
  `;

  if (whereClauses.length > 0) {
    baseQuery += ` WHERE ${whereClauses.join(' AND ')}`;
  }

  if (optimize === 'cost') {
    baseQuery += ` ORDER BY s.base_price ASC, s.start_time ASC`;
  } else {
    baseQuery += ` ORDER BY s.start_time ASC`;
  }

  baseQuery += ` LIMIT 1`;

  const rows = await query(baseQuery, queryParams);
  return rows[0] || null;
}

module.exports = {
  getCheapestFridayEveningShow,
  findShowByCriteria
};
