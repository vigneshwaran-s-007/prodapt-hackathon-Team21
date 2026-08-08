// src/repositories/payment.repo.js — payments table access.
// provider_ref is UNIQUE — the idempotency key for confirm.

const { run, exec } = require('./_db');

async function create({ booking_id, provider, provider_ref, amount, status = 'pending' }, conn) {
  const result = await exec(
    conn,
    'INSERT INTO payments (booking_id, provider, provider_ref, status, amount) VALUES (?, ?, ?, ?, ?)',
    [booking_id, provider, provider_ref, status, amount]
  );
  return result.insertId;
}

async function findByProviderRef(providerRef, conn) {
  const rows = await run(
    conn,
    'SELECT id, booking_id, provider, provider_ref, status, amount FROM payments WHERE provider_ref = ?',
    [providerRef]
  );
  return rows[0] || null;
}

async function markStatusByRef(providerRef, status, conn) {
  await exec(conn, 'UPDATE payments SET status = ? WHERE provider_ref = ?', [status, providerRef]);
}

module.exports = { create, findByProviderRef, markStatusByRef };
