import { z } from 'zod';
import { badRequest } from '../lib/AppError.js';
import * as theatreService from '../services/theatreService.js';

// Controllers adapt HTTP <-> services; they never run SQL. Zod validates the query.
const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

// GET /api/theatres/nearby?lat=&lng=  → [{id,name,lat,lng,distance_km}] sorted asc
export async function getNearby(req, res, next) {
  try {
    const parsed = nearbyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw badRequest('lat and lng are required numeric query params');
    }
    const { lat, lng } = parsed.data;
    const results = await theatreService.nearby(lat, lng);
    res.json(results);
  } catch (err) {
    next(err);
  }
}
