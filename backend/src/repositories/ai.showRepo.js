const { query } = require('../../db/pool');

async function getCheapestFridayEveningShow() {
  const rows = await query(`
    SELECT s.id FROM shows s
    JOIN movies m ON m.id = s.movie_id
    WHERE DAYOFWEEK(s.start_time) = 6
    ORDER BY s.base_price ASC LIMIT 1
  `);
  return rows[0] || null;
}

async function findShowByCriteria(movieTitle, targetDate, timePref, optimize) {
  const where = [];
  const params = [];
  if (movieTitle) { where.push('m.title LIKE ?'); params.push(`%${movieTitle}%`); }
  if (targetDate) { where.push('DATE(s.start_time) = ?'); params.push(targetDate); }
  if (timePref === 'morning')   where.push("TIME(s.start_time) BETWEEN '06:00:00' AND '12:00:00'");
  if (timePref === 'afternoon') where.push("TIME(s.start_time) BETWEEN '12:00:00' AND '17:00:00'");
  if (timePref === 'evening')   where.push("TIME(s.start_time) BETWEEN '17:00:00' AND '20:00:00'");
  if (timePref === 'night')     where.push("TIME(s.start_time) BETWEEN '20:00:00' AND '23:59:59'");

  let sql = 'SELECT s.id, s.start_time, s.base_price FROM shows s JOIN movies m ON m.id = s.movie_id';
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += optimize === 'cost' ? ' ORDER BY s.base_price ASC, s.start_time ASC' : ' ORDER BY s.start_time ASC';
  sql += ' LIMIT 1';

  const rows = await query(sql, params);
  return rows[0] || null;
}

module.exports = { getCheapestFridayEveningShow, findShowByCriteria };
