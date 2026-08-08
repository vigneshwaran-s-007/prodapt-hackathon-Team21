import { z } from 'zod';
import { badRequest } from '../lib/AppError.js';
import { getPaymentProvider } from '../services/payments/index.js';
import { getPaymentRef } from '../services/payments/stripeConfirm.js';

// DEMO-ONLY — NOT part of the frozen contract.
// These endpoints let Person 4's standalone Vite harness exercise the payment flow
// without Person 1's booking service. They deliberately mirror the FROZEN response
// shapes (POST /api/bookings, POST /api/payments/confirm) so the frontend is written
// against the real contract. Delete this controller + its routes once Person 1's
// real endpoints are wired in.

const createBookingSchema = z.object({
  amount: z.coerce.number().positive(),
});

// Mimics POST /api/bookings → {bookingId, amount, clientSecret}
export async function createBooking(req, res, next) {
  try {
    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest('amount (positive number) is required');
    const { amount } = parsed.data;
    const bookingId = `demo_${Date.now()}`;
    const { clientSecret } = await getPaymentProvider().createIntent(amount, bookingId);
    res.json({ bookingId, amount, clientSecret });
  } catch (err) {
    next(err);
  }
}

const confirmSchema = z.object({
  bookingId: z.union([z.string(), z.number()]),
  provider_ref: z.string().min(1),
});

// Mimics POST /api/payments/confirm → {status:'confirmed', ticket}
export async function confirmPayment(req, res, next) {
  try {
    const parsed = confirmSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest('bookingId and provider_ref are required');
    const { bookingId, provider_ref } = parsed.data;
    // In the real flow Person 1 owns the txn; here we just verify the ref succeeded.
    const { status } = await getPaymentRef(provider_ref);
    if (status !== 'succeeded') throw badRequest(`payment not succeeded (status=${status})`);
    res.json({
      status: 'confirmed',
      ticket: {
        bookingId,
        provider_ref,
        issuedAt: new Date().toISOString(),
        note: 'DEMO ticket — real ticket is issued by Person 1 confirm txn',
      },
    });
  } catch (err) {
    next(err);
  }
}
