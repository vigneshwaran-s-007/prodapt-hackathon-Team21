import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { router } from './routes/index.js';
import { AppError } from './lib/AppError.js';

// Stateless Express app. Routes → Controllers → Services → Repositories.
export function createApp() {
  const app = express();

  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json());

  app.use('/api', router);

  // Unknown route → frozen error shape.
  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
  });

  // Central error middleware — always emits { error: { code, message } }.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.httpStatus).json({ error: { code: err.code, message: err.message } });
    }
    console.error('[unhandled]', err);
    return res
      .status(500)
      .json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });

  return app;
}
