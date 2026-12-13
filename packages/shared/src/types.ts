/**
 * Domain types shared by web, mobile and (later) the Supabase edge functions.
 * Runtime validation lives in `schemas/ride.ts`; these types are inferred from
 * those schemas wherever possible so there is exactly one definition.
 */

export type RideDirection = 'FROM_PILANI' | 'TO_PILANI' | 'LOCAL_SHORT_RUN';

export type VehiclePreference =
  | 'SU_CAB'
  | 'PRIVATE_CAB'
  | 'AUTO'
  | 'TRAIN_BUS_COMPANION';

export type RideRole = 'RIDER' | 'HOST';

export type RideStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'LOCKED'
  | 'DEPARTED'
  | 'COMPLETED'
  | 'CANCELLED';

/** The 1-tap status pills inside an active ride (anti-ghosting nudges). */
export type RideSignal =
  | 'ON_TIME'
  | 'DELAYED'
  | 'AT_MAIN_GATE'
  | 'NEED_ONE_MORE';

/** Named hubs around campus. Kept as data so the UI, AI prompt and matcher agree. */
export interface Hub {
  id: string;
  label: string;
  /** Alternative spellings the AI parser and matcher should treat as the same place. */
  aliases: string[];
  direction: RideDirection;
  /** Rough road distance from the Pilani campus gate, in km. Used for fare estimates. */
  kmFromCampus: number;
}

export interface MatchBreakdown {
  score: number;
  route: number;
  time: number;
  seats: number;
  luggage: number;
  /** Human badge, e.g. "96% Match · Departs 25m after your flight". */
  badge: string;
  /** Reasons the ride was ranked down, shown on the card. */
  warnings: string[];
}
