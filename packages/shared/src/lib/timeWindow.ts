/**
 * Flexible time-window maths (problem #2 in the brief).
 *
 * Every ride is a window, not a minute: `targetTime ± flexWindowMinutes`.
 * Two rides are compatible when their windows overlap, and the score grows with
 * how much of the shorter window is covered — not with how close the centres are.
 */

export interface TimeWindow {
  start: number;
  end: number;
}

const MINUTE = 60_000;

export function toWindow(targetTime: string | Date, flexWindowMinutes: number): TimeWindow {
  const centre = new Date(targetTime).getTime();
  const half = Math.max(0, flexWindowMinutes) * MINUTE;
  return { start: centre - half, end: centre + half };
}

export function windowLength(window: TimeWindow): number {
  return Math.max(0, window.end - window.start);
}

/** Overlap of two windows in minutes. 0 when they only touch. */
export function overlapMinutes(a: TimeWindow, b: TimeWindow): number {
  const start = Math.max(a.start, b.start);
  const end = Math.min(a.end, b.end);
  return end > start ? (end - start) / MINUTE : 0;
}

/**
 * 0–1 compatibility for two windows.
 *
 * Two exact-minute rides at the same instant share no width, so we award a
 * "centre proximity" floor: identical centres still score 1, centres 60 min
 * apart score 0. This keeps `flexWindowMinutes: 0` usable.
 */
export function timeWindowScore(a: TimeWindow, b: TimeWindow): number {
  const shorter = Math.min(windowLength(a), windowLength(b));
  if (shorter === 0) {
    const gapMinutes = Math.abs((a.start + a.end) / 2 - (b.start + b.end) / 2) / MINUTE;
    return clamp01(1 - gapMinutes / 60);
  }
  const overlap = overlapMinutes(a, b);
  const coverage = clamp01(overlap / (shorter / MINUTE));
  return coverage;
}

/**
 * Signed gap in minutes from one departure to another, positive when `b`
 * leaves after `a`. Drives the badge copy "Departs 25m after your flight".
 */
export function departureGapMinutes(a: string | Date, b: string | Date): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / MINUTE);
}

export function formatGap(minutes: number): string {
  const abs = Math.abs(minutes);
  if (abs < 60) return `${abs}m`;
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
