/**
 * Fare splitting (problem #3: one-tap split + WhatsApp bridge).
 *
 * The whole cab is quoted up front, so the per-head amount is just
 * `(total + luggage surcharge) / heads`, rounded to a friendly ₹10.
 */

import { formatIST } from './dateFormat';

export interface FareSplitOptions {
  /** Rupees per trolley bag that does not fit the boot baseline. */
  luggageRate?: number;
  /** How many bags the boot covers before the surcharge kicks in. */
  freeLuggage?: number;
  /** Round the per-head amount to this step, in rupees. */
  roundTo?: number;
  /** Driver tip / toll buffer, in rupees, split evenly. */
  buffer?: number;
}

export interface FareSplit {
  totalFare: number;
  luggageSurcharge: number;
  heads: number;
  perPerson: number;
  /** What the host is out of pocket after collecting everyone's share. */
  hostPays: number;
  remainder: number;
}

export function splitFare(
  totalFare: number,
  heads: number,
  luggageCount = 0,
  options: FareSplitOptions = {},
): FareSplit {
  const { luggageRate = 50, freeLuggage = 2, roundTo = 10, buffer = 0 } = options;
  const safeHeads = Math.max(1, Math.floor(heads));
  const chargeableBags = Math.max(0, luggageCount - freeLuggage);
  const luggageSurcharge = chargeableBags * luggageRate;
  const pot = Math.max(0, totalFare) + luggageSurcharge + Math.max(0, buffer);

  const raw = pot / safeHeads;
  const perPerson = roundTo > 0 ? Math.round(raw / roundTo) * roundTo : Math.round(raw);

  return {
    totalFare: Math.max(0, totalFare),
    luggageSurcharge,
    heads: safeHeads,
    perPerson,
    hostPays: Math.max(0, pot - perPerson * (safeHeads - 1)),
    remainder: Math.max(0, pot - perPerson * safeHeads),
  };
}

/**
 * ₹ formatting with Indian digit grouping (1,05,000 — not 105,000).
 * Hand-rolled on purpose: `toLocaleString('en-IN')` depends on the ICU build,
 * so a Node-rendered string and a browser-rendered string can disagree.
 */
export function formatRupees(amount: number): string {
  const rounded = Math.round(amount);
  const negative = rounded < 0;
  const digits = Math.abs(rounded).toString();

  let grouped = digits.slice(-3);
  let rest = digits.slice(0, -3);
  while (rest.length > 2) {
    grouped = `${rest.slice(-2)},${grouped}`;
    rest = rest.slice(0, -2);
  }
  if (rest) grouped = `${rest},${grouped}`;

  return `${negative ? '-' : ''}₹${grouped}`;
}

/**
 * The one-tap WhatsApp handoff. Returns a `https://wa.me` deep link with the
 * route, time, riders and split already written out, so nobody retypes it.
 */
export function buildWhatsAppInvite(input: {
  origin: string;
  destination: string;
  departAt: string | Date;
  riders: string[];
  perPerson: number;
  vehicleLabel?: string;
}): string {
  const when = formatIST(input.departAt);
  const lines = [
    `🚕 ${input.origin} → ${input.destination}`,
    `🕒 ${when}`,
    input.vehicleLabel ? `🚗 ${input.vehicleLabel}` : null,
    input.riders.length > 0 ? `👥 ${input.riders.join(', ')}` : null,
    `💸 ${formatRupees(input.perPerson)} each (split, no haggling)`,
    '',
    'Reply here if you are in — I will lock the seats.',
  ].filter((line): line is string => line !== null);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
