const { haversineKm } = require('../lib/haversine');
const theatreRepo = require('../repositories/theatre.repo');

async function nearby(lat, lng) {
  const theatres = await theatreRepo.findAll();
  return theatres
    .map((t) => ({
      id: t.id,
      name: t.name,
      lat: t.lat,
      lng: t.lng,
      distance_km: Math.round(haversineKm(lat, lng, t.lat, t.lng) * 100) / 100,
    }))
    .sort((a, b) => a.distance_km - b.distance_km);
}

module.exports = { nearby };
