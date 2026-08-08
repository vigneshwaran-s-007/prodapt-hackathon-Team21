import { haversineKm } from '../lib/haversine.js';
import { getTheatreRepository } from '../repositories/theatreRepository.js';

// Ranks theatres by proximity to a point using Haversine distance (free — no
// Google Distance Matrix). Services never touch req/res; the controller adapts HTTP.
// The repo is injectable so the ranking logic can be unit-tested with a fake.

/**
 * @param {number} lat @param {number} lng
 * @param {{ findAll: () => Promise<Array> }} [repo] injectable repository
 * @returns {Promise<Array<{id:number,name:string,lat:number,lng:number,distance_km:number}>>}
 */
export async function nearby(lat, lng, repo = getTheatreRepository()) {
  const theatres = await repo.findAll();
  return theatres
    .map((t) => {
      // Defensive: DECIMAL may arrive as a string from some repos.
      const tLat = Number(t.lat);
      const tLng = Number(t.lng);
      return {
        id: Number(t.id),
        name: t.name,
        lat: tLat,
        lng: tLng,
        distance_km: Math.round(haversineKm(lat, lng, tLat, tLng) * 100) / 100,
      };
    })
    .sort((a, b) => a.distance_km - b.distance_km);
}
