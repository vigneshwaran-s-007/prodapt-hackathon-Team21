const { query } = require('../../db/pool');

async function findAll() {
  const rows = await query('SELECT id, name, location, lat, lng, screens FROM theatres');
  return rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    location: r.location,
    lat: Number(r.lat),
    lng: Number(r.lng),
    screens: Number(r.screens),
  }));
}

module.exports = { findAll };
