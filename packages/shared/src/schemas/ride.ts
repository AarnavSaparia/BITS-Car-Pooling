import { z } from 'zod';

/**
 * Step 1 — Ride schemas.
 *
 * These are the single contract for: the AI parser's JSON Schema (Step 3),
 * the Supabase tables (Step 4) and both clients. Zod runs on the server, so a
 * hallucinated field from the model is rejected before it can reach a row.
 */

export const rideDirectionSchema = z.enum([
  'FROM_PILANI',
  'TO_PILANI',
  'LOCAL_SHORT_RUN',
]);

export const vehiclePreferenceSchema = z.enum([
  'SU_CAB',
  'PRIVATE_CAB',
  'AUTO',
  'TRAIN_BUS_COMPANION',
]);

export const rideRoleSchema = z.enum(['RIDER', 'HOST']);

export const rideStatusSchema = z.enum([
  'DRAFT',
  'OPEN',
  'LOCKED',
  'DEPARTED',
  'COMPLETED',
  'CANCELLED',
]);

export const rideSignalSchema = z.enum([
  'ON_TIME',
  'DELAYED',
  'AT_MAIN_GATE',
  'NEED_ONE_MORE',
]);

/** Accepts any ISO-8601 string that `Date.parse` understands. */
export const isoDateTimeSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Expected an ISO-8601 date-time string',
  });

export const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a YYYY-MM-DD calendar date');

/**
 * What a student means by a ride: "Delhi T3 at 6am, ±90 min, 2 bags, 1 seat".
 * Produced either by the AI Drop parser or by the editable confirmation chips.
 */
export const rideIntentSchema = z
  .object({
    role: rideRoleSchema.default('RIDER'),
    origin: z.string().min(1, 'Origin is required'),
    destination: z.string().min(1, 'Destination is required'),
    direction: rideDirectionSchema,
    date: calendarDateSchema,
    /** Centre of the window, ISO-8601. */
    targetTime: isoDateTimeSchema,
    /** Half-width of the acceptable departure window. 0 = exact minute. */
    flexWindowMinutes: z.number().int().min(0).max(240).default(60),
    seatsNeeded: z.number().int().min(1).max(4).optional(),
    seatsAvailable: z.number().int().min(1).max(6).optional(),
    /** Trolley-sized bags. 0 for a backpack-only run. */
    luggageCount: z.number().int().min(0).max(6).default(1),
    vehiclePreference: vehiclePreferenceSchema.default('SU_CAB'),
    notes: z.string().max(280).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === 'RIDER' && value.seatsNeeded === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['seatsNeeded'],
        message: 'A rider must specify seatsNeeded',
      });
    }
    if (value.role === 'HOST' && value.seatsAvailable === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['seatsAvailable'],
        message: 'A host must specify seatsAvailable',
      });
    }
  });

/** A published ride, as stored and as shown in the Explore feed. */
export const rideListingSchema = z.object({
  id: z.string().min(1),
  hostId: z.string().min(1),
  hostName: z.string().min(1),
  hostHostel: z.string().optional(),
  origin: z.string().min(1),
  destination: z.string().min(1),
  direction: rideDirectionSchema,
  departAt: isoDateTimeSchema,
  flexWindowMinutes: z.number().int().min(0).max(240),
  vehicle: vehiclePreferenceSchema,
  totalSeats: z.number().int().min(1).max(6),
  seatsTaken: z.number().int().min(0).max(6),
  /** Total quoted fare for the whole cab, in rupees. */
  totalFare: z.number().min(0),
  /** How many trolley bags the boot realistically swallows. */
  luggageCapacity: z.number().int().min(0).max(8),
  status: rideStatusSchema,
  createdAt: isoDateTimeSchema,
  notes: z.string().max(280).optional(),
});

/** Live seat state pushed over Supabase Realtime in Step 4. */
export const seatLockSchema = z.object({
  rideId: z.string().min(1),
  userId: z.string().min(1),
  seats: z.number().int().min(1).max(4),
  luggageCount: z.number().int().min(0).max(6).default(0),
  lockedAt: isoDateTimeSchema,
  expiresAt: isoDateTimeSchema,
});

export type RideIntent = z.infer<typeof rideIntentSchema>;
export type RideListing = z.infer<typeof rideListingSchema>;
export type SeatLock = z.infer<typeof seatLockSchema>;

/** Shape handed to the Gemini call in Step 3. Kept beside the Zod schema so they cannot drift. */
export const rideParseResponseSchema = z.object({
  intent: rideIntentSchema,
  confidence: z.number().min(0).max(1),
  /** Fields the model was unsure about — highlighted in amber on the chips. */
  uncertainFields: z.array(z.string()).default([]),
});
export type RideParseResponse = z.infer<typeof rideParseResponseSchema>;
