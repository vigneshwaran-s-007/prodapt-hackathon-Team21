// db/pool.js — mysql2 connection pool (raw driver, no ORM).
//
// Exports:
//   pool           — the raw mysql2/promise pool (use for direct .query if needed)
//   query(sql, p)  — convenience helper: runs a parameterised query, returns rows
//   getConnection()— checks out a single connection from the pool. Use this for
//                    transactions (beginTransaction / SELECT ... FOR UPDATE /
//                    commit / rollback). ALWAYS release it in a finally block.
//
// All config comes from environment variables — nothing is hardcoded.
// Load the repo-root .env here so the pool has correct settings no matter which
// module imports it first (dotenv won't override vars already set by the app).
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'moviebooking',
  waitForConnections: true,
  connectionLimit: Number(process.env.MYSQL_POOL_SIZE || 10),
  queueLimit: 0,
  // Keep DATETIME/TIMESTAMP as strings so the API layer controls formatting
  // instead of the driver silently applying the server's timezone.
  dateStrings: true,
  // Decimal columns (prices/amounts) come back as strings to avoid float drift.
  decimalNumbers: false,
});

/**
 * Run a parameterised query and return just the rows.
 * @param {string} sql    SQL with `?` placeholders.
 * @param {Array}  params Values bound to the placeholders.
 * @returns {Promise<Array>}
 */
async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/**
 * Check out a dedicated connection for a transaction.
 * Caller is responsible for release():
 *
 *   const conn = await getConnection();
 *   try {
 *     await conn.beginTransaction();
 *     await conn.query('SELECT ... FOR UPDATE', [...]);
 *     ...
 *     await conn.commit();
 *   } catch (e) {
 *     await conn.rollback();
 *     throw e;
 *   } finally {
 *     conn.release();
 *   }
 *
 * @returns {Promise<import('mysql2/promise').PoolConnection>}
 */
function getConnection() {
  return pool.getConnection();
}

module.exports = { pool, query, getConnection };
