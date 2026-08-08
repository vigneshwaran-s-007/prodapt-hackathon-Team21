// src/repositories/user.repo.js — users table access.

const { run, exec } = require('./_db');

async function findById(id, conn) {
  const rows = await run(conn, 'SELECT id, google_id, email, name, created_at FROM users WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findByGoogleId(googleId, conn) {
  const rows = await run(conn, 'SELECT id, google_id, email, name, created_at FROM users WHERE google_id = ?', [googleId]);
  return rows[0] || null;
}

async function create({ google_id, email, name }, conn) {
  const result = await exec(conn, 'INSERT INTO users (google_id, email, name) VALUES (?, ?, ?)', [google_id, email, name]);
  return findById(result.insertId, conn);
}

/**
 * Find a user by google_id or create one. Returns { user, isNew }.
 * isNew drives the onboarding show/skip decision on the client.
 */
async function findOrCreateByGoogle({ google_id, email, name }, conn) {
  const existing = await findByGoogleId(google_id, conn);
  if (existing) return { user: existing, isNew: false };
  const user = await create({ google_id, email, name }, conn);
  return { user, isNew: true };
}

module.exports = { findById, findByGoogleId, create, findOrCreateByGoogle };
