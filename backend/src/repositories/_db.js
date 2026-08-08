// src/repositories/_db.js — shared repo helpers.
//
// Every repo function takes an optional `executor` as its last argument so the
// same query works inside a transaction (pass the checked-out connection) or
// standalone (defaults to the pool). Both expose the same `.query()` API.

const { pool } = require('../../db/pool');

/** Run a parameterised query, return just the rows. */
async function run(executor, sql, params = []) {
  const [rows] = await (executor || pool).query(sql, params);
  return rows;
}

/** Run an INSERT/UPDATE, return the raw ResultSetHeader (insertId, affectedRows). */
async function exec(executor, sql, params = []) {
  const [result] = await (executor || pool).query(sql, params);
  return result;
}

module.exports = { pool, run, exec };
