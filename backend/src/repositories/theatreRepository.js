import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

// Theatre data access. Two implementations behind one factory keyed by
// THEATRES_SOURCE:
//   - 'static' (default): in-memory seed → zero infra, runs offline.
//   - 'db': reads Person 5's canonical `theatres` table via mysql2.
// Only repositories issue SQL/data access (layering rule).

// 12 real Chennai venues, mirroring Person 5's seed shape {id,name,location,lat,lng,screens}.
// Canonical truth is the DB; this list is the offline fallback and is kept coordinate-
// compatible so it drops straight onto Google Maps.
const STATIC_THEATRES = [
  { id: 1, name: 'AGS Cinemas', location: 'T. Nagar, Chennai', lat: 13.0418, lng: 80.2341, screens: 4 },
  { id: 2, name: 'PVR VR Mall', location: 'Anna Nagar, Chennai', lat: 13.0850, lng: 80.2101, screens: 6 },
  { id: 3, name: 'Sathyam Cinemas', location: 'Royapettah, Chennai', lat: 13.0569, lng: 80.2607, screens: 6 },
  { id: 4, name: 'INOX Chennai Citi Centre', location: 'Mylapore, Chennai', lat: 13.0335, lng: 80.2712, screens: 4 },
  { id: 5, name: 'Rohini Silver Screens', location: 'Koyambedu, Chennai', lat: 13.0694, lng: 80.1948, screens: 3 },
  { id: 6, name: 'Kasi Theatre', location: 'Ashok Nagar, Chennai', lat: 13.0389, lng: 80.2100, screens: 2 },
  { id: 7, name: 'PVR Grand Galada', location: 'Pallavaram, Chennai', lat: 12.9675, lng: 80.1500, screens: 5 },
  { id: 8, name: 'Escape Cinemas', location: 'Express Avenue, Chennai', lat: 13.0596, lng: 80.2641, screens: 8 },
  { id: 9, name: 'Vetri Theatres', location: 'Chromepet, Chennai', lat: 12.9516, lng: 80.1462, screens: 2 },
  { id: 10, name: 'Jazz Cinemas LUXE', location: 'Vadapalani, Chennai', lat: 13.0503, lng: 80.2121, screens: 5 },
  { id: 11, name: 'Mayajaal Multiplex', location: 'ECR, Chennai', lat: 12.8300, lng: 80.2400, screens: 15 },
  { id: 12, name: 'Abirami Mega Mall', location: 'Purasawalkam, Chennai', lat: 13.0878, lng: 80.2565, screens: 6 },
];

// Lazily-created shared pool (only when THEATRES_SOURCE=db).
let pool = null;
function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.mysql.host,
      port: env.mysql.port,
      user: env.mysql.user,
      password: env.mysql.password,
      database: env.mysql.database,
      waitForConnections: true,
      connectionLimit: 5,
    });
  }
  return pool;
}

const staticRepo = {
  async findAll() {
    return STATIC_THEATRES.map((t) => ({ ...t }));
  },
};

const dbRepo = {
  async findAll() {
    const [rows] = await getPool().query(
      'SELECT id, name, location, lat, lng, screens FROM theatres'
    );
    // mysql2 returns DECIMAL columns (lat/lng) as strings — coerce to Number.
    return rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      location: r.location,
      lat: Number(r.lat),
      lng: Number(r.lng),
      screens: Number(r.screens),
    }));
  },
};

/**
 * @returns {{ findAll: () => Promise<Array> }}
 */
export function getTheatreRepository() {
  return env.theatresSource === 'db' ? dbRepo : staticRepo;
}

// Exported for tests / seed reference.
export { STATIC_THEATRES };
