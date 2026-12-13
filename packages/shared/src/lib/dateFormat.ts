/**
 * Deterministic date/time formatting.
 *
 * `Intl.DateTimeFormat('en-IN', …)` is NOT safe to use during server rendering:
 * Node ships a different ICU build from the browser, so the same options produce
 * "Sun, 13 Dec at 4:30 PM" on the server and "Sun, 13 Dec, 4:30 pm" in Chrome.
 * React sees two different trees and hydration fails.
 *
 * So the formatting is done by hand: shift the instant into IST (UTC+5:30, no
 * DST, so a fixed offset is exact) and read the UTC parts off the shifted date.
 * Byte-identical output on Node, Chrome, Safari and Hermes.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export interface ISTParts {
  weekday: string;
  day: number;
  month: string;
  monthIndex: number;
  year: number;
  /** 12-hour clock, 1–12. */
  hour12: number;
  minute: number;
  period: 'am' | 'pm';
  /** 0–23, IST. */
  hour24: number;
}

export function istParts(value: string | Date): ISTParts | null {
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  if (Number.isNaN(time)) return null;

  const shifted = new Date(time + IST_OFFSET_MS);
  const hour24 = shifted.getUTCHours();
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return {
    weekday: WEEKDAYS[shifted.getUTCDay()] ?? '',
    day: shifted.getUTCDate(),
    month: MONTHS[shifted.getUTCMonth()] ?? '',
    monthIndex: shifted.getUTCMonth(),
    year: shifted.getUTCFullYear(),
    hour12,
    minute: shifted.getUTCMinutes(),
    period: hour24 >= 12 ? 'pm' : 'am',
    hour24,
  };
}

/** "Sun, 13 Dec, 4:30 pm" — the format used on every card and in the WhatsApp text. */
export function formatIST(value: string | Date): string {
  const parts = istParts(value);
  if (!parts) return '';
  const minute = String(parts.minute).padStart(2, '0');
  return `${parts.weekday}, ${parts.day} ${parts.month}, ${parts.hour12}:${minute} ${parts.period}`;
}

/** "4:30 pm" — time only. */
export function formatISTTime(value: string | Date): string {
  const parts = istParts(value);
  if (!parts) return '';
  return `${parts.hour12}:${String(parts.minute).padStart(2, '0')} ${parts.period}`;
}
