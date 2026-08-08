import dotenv from 'dotenv';

dotenv.config();

// Central, validated view of environment. All secrets come from env only.
export const env = {
  port: Number(process.env.PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  // Payments
  paymentProvider: (process.env.PAYMENT_PROVIDER || 'mock').toLowerCase(),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',

  // Theatres
  theatresSource: (process.env.THEATRES_SOURCE || 'static').toLowerCase(),

  // Demo routes (/api/demo/*) stand in for Person 1's real booking/confirm
  // endpoints so this slice runs standalone. The integration agent sets
  // DEMO_ROUTES=false once Person 1's real endpoints are wired in.
  demoRoutes: (process.env.DEMO_ROUTES ?? 'true').toLowerCase() !== 'false',

  // MySQL (only used when theatresSource === 'db')
  mysql: {
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'movie_booking',
  },
};

// Guardrail: if PAYMENT_PROVIDER=stripe but no key, fall back to mock loudly
// rather than crash — the slice must always be runnable.
if (env.paymentProvider === 'stripe' && !env.stripeSecretKey) {
  console.warn(
    '[config] PAYMENT_PROVIDER=stripe but STRIPE_SECRET_KEY is empty; falling back to mock provider.'
  );
  env.paymentProvider = 'mock';
}
