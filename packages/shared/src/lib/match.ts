import type { MatchBreakdown } from '../types';
import type { RideIntent, RideListing } from '../schemas/ride';
import { resolveHub } from '../hubs';
import { departureGapMinutes, formatGap, timeWindowScore, toWindow } from './timeWindow';

/**
 * Step 3 preview — the smart overlap / compatibility matchmaker.
 *
 * Score = route + time-window overlap + available seats + luggage capacity fit.
 * Luggage is weighted on purpose: the SU app happily puts four students with
 * four trolley bags into one sedan, and then the boot does not close.
 */

export const MATCH_WEIGHTS = {
  route: 0.45,
  time: 0.3,
  seats: 0.15,
  luggage: 0.1,
} as const;

/** Below this, the ride is not offered as a match at all. */
export const MATCH_FLOOR = 0.42;

export function scoreRide(intent: RideIntent, listing: RideListing): MatchBreakdown {
  const warnings: string[] = [];

  const route = routeScore(intent.origin, intent.destination, listing.origin, listing.destination);
  if (route < 0.6) warnings.push('Different route');

  const time = timeWindowScore(
    toWindow(intent.targetTime, intent.flexWindowMinutes),
    toWindow(listing.departAt, listing.flexWindowMinutes),
  );
  if (time === 0) warnings.push('Outside your time window');

  const seatsLeft = Math.max(0, listing.totalSeats - listing.seatsTaken);
  const wanted = Math.max(1, intent.seatsNeeded ?? 1);
  const seats = seatsLeft >= wanted ? 1 : seatsLeft === 0 ? 0 : (seatsLeft / wanted) * 0.5;
  if (seatsLeft === 0) warnings.push('Cab is full');
  else if (seatsLeft < wanted) warnings.push(`Only ${seatsLeft} seat${seatsLeft === 1 ? '' : 's'} left`);

  const luggage = luggageScore(intent.luggageCount, listing.luggageCapacity, seatsLeft);
  if (luggage < 0.7) warnings.push('Tight for your bags');

  const score =
    route * MATCH_WEIGHTS.route +
    time * MATCH_WEIGHTS.time +
    seats * MATCH_WEIGHTS.seats +
    luggage * MATCH_WEIGHTS.luggage;

  const percent = Math.round(score * 100);
  const gap = departureGapMinutes(intent.targetTime, listing.departAt);
  const destinationIsHub = resolveHub(listing.destination) !== null;
  const noun = destinationIsHub ? 'your flight' : 'your time';
  const timing =
    gap === 0
      ? 'Leaves exactly on time'
      : gap > 0
        ? `Departs ${formatGap(gap)} after ${noun}`
        : `Departs ${formatGap(gap)} before ${noun}`;

  return {
    score,
    route,
    time,
    seats,
    luggage,
    badge: `${percent}% Match · ${timing}`,
    warnings,
  };
}

/** Rank a feed for one intent, best first, dropping anything under the floor. */
export function rankRides(
  intent: RideIntent,
  listings: RideListing[],
): Array<RideListing & { match: MatchBreakdown }> {
  return listings
    .filter((listing) => listing.status === 'OPEN' || listing.status === 'LOCKED')
    .map((listing) => ({ ...listing, match: scoreRide(intent, listing) }))
    .filter((entry) => entry.match.score >= MATCH_FLOOR)
    .sort((a, b) => b.match.score - a.match.score);
}

/** 0–1 similarity of two place strings, hub-aware. */
export function placeScore(a: string, b: string): number {
  const hubA = resolveHub(a);
  const hubB = resolveHub(b);
  if (hubA && hubB) return hubA.id === hubB.id ? 1 : 0.15;

  const na = normalise(a);
  const nb = normalise(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;

  const tokensA = new Set(na.split(' ').filter(Boolean));
  const tokensB = new Set(nb.split(' ').filter(Boolean));
  let shared = 0;
  for (const token of tokensA) if (tokensB.has(token)) shared += 1;
  const union = new Set([...tokensA, ...tokensB]).size;
  if (union === 0) return 0;
  return 0.3 + 0.55 * (shared / union);
}

export function routeScore(
  intentOrigin: string,
  intentDestination: string,
  listingOrigin: string,
  listingDestination: string,
): number {
  const origin = placeScore(intentOrigin, listingOrigin);
  const destination = placeScore(intentDestination, listingDestination);
  // Destination carries slightly more weight: being dropped at the right terminal matters more.
  return origin * 0.45 + destination * 0.55;
}

/**
 * A small sedan boot holds ~2 trolleys. Anything beyond that either rides on
 * laps or does not go, so the score falls away fast once capacity is exceeded.
 */
export function luggageScore(
  luggageNeeded: number,
  capacity: number,
  seatsLeft: number,
): number {
  if (luggageNeeded <= 0) return 1;
  if (capacity <= 0) return 0.2;
  if (luggageNeeded <= capacity) {
    const headroom = (capacity - luggageNeeded) / capacity;
    return 0.85 + 0.15 * headroom;
  }
  const overflow = luggageNeeded - capacity;
  return Math.max(0.1, 0.6 - overflow * 0.2) * (seatsLeft > 0 ? 1 : 0.5);
}

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
