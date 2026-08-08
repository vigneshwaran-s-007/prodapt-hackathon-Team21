// server/src/validation/aiValidator.js — Zod validation schemas
const { z } = require('zod');

// Schema for incoming request body on POST /api/ai/intent
const postIntentSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty'),
  context: z.object({
    activeRoute: z.string().optional(),
    currentMovieId: z.number().or(z.string()).optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    seatSelectionContext: z.object({
      showId: z.number().optional(),
      count: z.number().optional()
    }).optional()
  }).optional()
});

// Schema to validate and parse Claude's structured JSON output
const modelOutputSchema = z.object({
  intent: z.enum(['navigate_to_seatmap', 'filter_showcase', 'suggest_theatre', 'unknown']),
  params: z.object({
    genre: z.string().optional(),
    language: z.string().optional(),
    seat_type: z.enum(['regular', 'premium', 'recliner']).optional(),
    count: z.number().optional(),
    day: z.string().optional(),
    time_pref: z.enum(['morning', 'afternoon', 'evening', 'night']).optional(),
    optimize: z.enum(['cost', 'view']).optional(),
    movie_title: z.string().optional(),
    theatre_name: z.string().optional()
  }).default({})
});

module.exports = {
  postIntentSchema,
  modelOutputSchema
};
