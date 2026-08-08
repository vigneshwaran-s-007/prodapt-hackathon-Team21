import { Router } from 'express';
import { env } from '../config/env.js';
import * as theatreController from '../controllers/theatreController.js';
import * as demoController from '../controllers/demoController.js';

// Routes → Controllers only. All endpoints live under /api (mounted in app.js).
export const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));

// FROZEN CONTRACT — owned by Person 4.
router.get('/theatres/nearby', theatreController.getNearby);

// DEMO-ONLY (not in the frozen contract) — see demoController.js.
// Mounted only when DEMO_ROUTES is enabled (default). The integration agent
// sets DEMO_ROUTES=false once Person 1's real /api/bookings + /api/payments/confirm
// endpoints exist; this whole block (and demoController.js) can then be deleted.
if (env.demoRoutes) {
  router.post('/demo/bookings', demoController.createBooking);
  router.post('/demo/payments/confirm', demoController.confirmPayment);
}
