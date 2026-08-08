const { z } = require('zod');
const theatreService = require('../services/theatre.service');

const schema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

async function getNearby(req, res, next) {
  try {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'lat and lng are required numeric query params' } });
    }
    const results = await theatreService.nearby(parsed.data.lat, parsed.data.lng);
    res.json(results);
  } catch (err) {
    next(err);
  }
}

module.exports = { getNearby };
