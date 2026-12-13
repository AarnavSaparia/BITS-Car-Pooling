/**
 * Display helpers. All formatting is deterministic (see `lib/dateFormat.ts` in
 * the shared package) so server and client markup match exactly.
 */

import { formatIST } from '@bits/shared';

export { formatIST };

export function formatWindow(flexMinutes: number): string {
  if (flexMinutes <= 0) return 'exact time';
  if (flexMinutes < 60) return `±${flexMinutes}m`;
  const hours = flexMinutes / 60;
  return `±${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
}

export const VEHICLE_LABEL: Record<string, string> = {
  SU_CAB: 'SU cab',
  PRIVATE_CAB: 'Private cab',
  AUTO: 'Auto',
  TRAIN_BUS_COMPANION: 'Train / bus companion',
};
