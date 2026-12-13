'use client';

import type { RideDoc } from '@/lib/firebase/rides';

/**
 * Ride alerts — proactive matching without a server.
 *
 * A student saves a watch ("anything to Delhi"), the app keeps listening to the
 * open-ride feed while it is open, and any ride that appears and matches drops a
 * notice into the bell plus a toast.
 *
 * Deliberately client-side: no Cloud Function, no Blaze plan, nothing to deploy.
 * The trade-off is honest — it only fires while the app is open. `functions/`
 * has the background version for when you want it to fire with the tab closed.
 */

const WATCH_KEY = 'pilot.watch';
const SEEN_KEY = 'pilot.alerts.seen';
const FEED_KEY = 'pilot.alerts.feed';

export interface Watch {
  origin: string;
  destination: string;
  /** Minutes of flexibility either side of `time`, or null for "any time". */
  flex: number | null;
  time: string | null;
  createdAt: number;
}

export interface RideAlert {
  id: string;
  rideId: string;
  title: string;
  body: string;
  at: number;
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked — alerts are a convenience, never a blocker */
  }
}

export function loadWatch(): Watch | null {
  return read<Watch | null>(WATCH_KEY, null);
}

export function saveWatch(watch: Watch | null): void {
  if (!watch) {
    window.localStorage.removeItem(WATCH_KEY);
    return;
  }
  write(WATCH_KEY, watch);
}

export function loadAlerts(): RideAlert[] {
  return read<RideAlert[]>(FEED_KEY, []);
}

export function clearAlerts(): void {
  write(FEED_KEY, []);
  write(SEEN_KEY, Date.now());
}

/** Loose place match: "delhi" hits "Delhi Airport T3" and "New Delhi". */
function placeMatches(watchText: string, rideText: string): boolean {
  const wanted = watchText.trim().toLowerCase();
  if (!wanted) return true;
  const haystack = rideText.toLowerCase();
  return wanted.split(/\s+/).every((word) => haystack.includes(word));
}

export function rideMatches(watch: Watch, ride: RideDoc): boolean {
  // A ride that has already left is not an alert — it is history.
  const depart = Date.parse(ride.departAt);
  if (Number.isNaN(depart) || depart < Date.now() - 60 * 60 * 1000) return false;

  if (!placeMatches(watch.origin, ride.origin)) return false;
  if (!placeMatches(watch.destination, ride.destination)) return false;

  if (watch.time && watch.flex !== null) {
    const [hours, minutes] = watch.time.split(':').map(Number);
    const wanted = new Date(ride.departAt);
    const ist = new Date(wanted.getTime() + 5.5 * 60 * 60 * 1000);
    const wantedMinutes = (hours ?? 0) * 60 + (minutes ?? 0);
    const rideMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    if (Math.abs(wantedMinutes - rideMinutes) > watch.flex) return false;
  }

  return Math.max(0, ride.totalSeats - ride.seatsTaken) > 0;
}

/**
 * Compare the live feed against what we have already alerted on.
 * Returns only the rides that are new since the last pass.
 */
export function newMatches(watch: Watch | null, rides: RideDoc[]): RideAlert[] {
  if (!watch) return [];
  const seen = new Set(read<string[]>(SEEN_KEY + '.rides', []));
  const fresh: RideAlert[] = [];

  for (const ride of rides) {
    if (seen.has(ride.id)) continue;
    if (ride.departAt && Date.parse(ride.departAt) < Date.now() - 60 * 60 * 1000) continue;
    if (!rideMatches(watch, ride)) continue;

    fresh.push({
      id: `ride-${ride.id}`,
      rideId: ride.id,
      title: `Seat to ${ride.destination}`,
      body: `${ride.origin} → ${ride.destination}, ${Math.max(0, ride.totalSeats - ride.seatsTaken)} seat(s) left.`,
      at: Date.now(),
    });
  }

  if (rides.length > 0) {
    const ids = rides.map((ride) => ride.id).slice(0, 200);
    write(SEEN_KEY + '.rides', ids);
  }

  if (fresh.length > 0) {
    const feed = [...fresh, ...loadAlerts()].slice(0, 12);
    write(FEED_KEY, feed);
  }

  return fresh;
}
