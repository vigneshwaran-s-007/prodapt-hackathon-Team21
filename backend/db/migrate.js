// db/migrate.js — dev migration runner.
//
// Runs schema.sql (which DROPs + recreates every table) then seed.sql.
// Safe to re-run any time in development — it always rebuilds from scratch.
//
//   npm run migrate
//
// Uses a one-off connection with multipleStatements enabled so it can execute
// whole .sql files. The app's runtime pool (db/pool.js) deliberately does NOT
// enable that, to keep the query surface safe.

// .env lives at the repo root (shared with docker-compose); load it explicitly.
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function runSqlFile(conn, file) {
  const sql = fs.readFileSync(file, 'utf8');
  if (!sql.trim()) return;
  await conn.query(sql);
  console.log(`  ✓ applied ${path.basename(file)}`);
}

async function main() {
  const database = process.env.MYSQL_DATABASE || 'moviebooking';

  // Connect WITHOUT selecting a database first, so we can create it if missing.
  const conn = await mysql.createConnection({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    multipleStatements: true, // needed to run full .sql files
  });

  try {
    console.log(`→ ensuring database \`${database}\` exists`);
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.query(`USE \`${database}\``);

    console.log('→ applying schema.sql');
    await runSqlFile(conn, path.join(__dirname, 'schema.sql'));

    const seedPath = path.join(__dirname, 'seed.sql');
    if (fs.existsSync(seedPath)) {
      console.log('→ applying seed.sql');
      await runSqlFile(conn, seedPath);
    } else {
      console.warn('  ! seed.sql not found — run `npm run seed:generate` first');
    }

    // Quick sanity summary so you can eyeball that the seed loaded.
    const [[c]] = await conn.query(
      `SELECT
         (SELECT COUNT(*) FROM movies)        AS movies,
         (SELECT COUNT(*) FROM theatres)      AS theatres,
         (SELECT COUNT(*) FROM shows)         AS shows,
         (SELECT COUNT(*) FROM seats)         AS seats,
         (SELECT COUNT(*) FROM bookings)      AS bookings,
         (SELECT COUNT(*) FROM booking_seats) AS booking_seats,
         (SELECT COUNT(*) FROM users)         AS users`
    );
    console.log('✓ migration complete:', c);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('✗ migration failed:', err.message);
  process.exit(1);
});
