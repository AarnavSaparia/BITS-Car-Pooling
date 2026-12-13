import type { Hub } from './types';

/**
 * The fixed set of places a BITS Pilani student actually travels to.
 * The AI prompt, the matcher and the UI chips all read from this list.
 */
export const HUBS: Hub[] = [
  {
    id: 'pilani-campus',
    label: 'Pilani Campus',
    aliases: ['bits pilani', 'campus', 'main gate', 'vidya vihar', 'pilani'],
    direction: 'TO_PILANI',
    kmFromCampus: 0,
  },
  {
    id: 'delhi-t3',
    label: 'Delhi Airport T3',
    aliases: ['igi', 't3', 'terminal 3', 'del airport', 'delhi airport'],
    direction: 'FROM_PILANI',
    kmFromCampus: 218,
  },
  {
    id: 'delhi-t1',
    label: 'Delhi Airport T1',
    aliases: ['t1', 'terminal 1', 'domestic airport'],
    direction: 'FROM_PILANI',
    kmFromCampus: 222,
  },
  {
    id: 'delhi-t2',
    label: 'Delhi Airport T2',
    aliases: ['t2', 'terminal 2'],
    direction: 'FROM_PILANI',
    kmFromCampus: 220,
  },
  {
    id: 'ndls',
    label: 'New Delhi Railway Station',
    aliases: ['ndls', 'new delhi station', 'new delhi rly'],
    direction: 'FROM_PILANI',
    kmFromCampus: 232,
  },
  {
    id: 'anand-vihar',
    label: 'Anand Vihar Terminal',
    aliases: ['anvt', 'anand vihar', 'anandvihar'],
    direction: 'FROM_PILANI',
    kmFromCampus: 246,
  },
  {
    id: 'sarai-rohilla',
    label: 'Sarai Rohilla',
    aliases: ['sarai rohilla', 'dEE', 'delhi sarai rohilla'],
    direction: 'FROM_PILANI',
    kmFromCampus: 228,
  },
  {
    id: 'gurgaon',
    label: 'Gurgaon',
    aliases: ['gurugram', 'cyber hub', 'cyber city'],
    direction: 'FROM_PILANI',
    kmFromCampus: 245,
  },
  {
    id: 'noida',
    label: 'Noida',
    aliases: ['greater noida', 'noida sector 62'],
    direction: 'FROM_PILANI',
    kmFromCampus: 262,
  },
  {
    id: 'jaipur-airport',
    label: 'Jaipur Airport',
    aliases: ['jai', 'jaipur airport', 'sanganer'],
    direction: 'FROM_PILANI',
    kmFromCampus: 205,
  },
  {
    id: 'jaipur-station',
    label: 'Jaipur Junction',
    aliases: ['jp', 'jaipur station', 'jaipur junction'],
    direction: 'FROM_PILANI',
    kmFromCampus: 196,
  },
  {
    id: 'loharu',
    label: 'Loharu Station',
    aliases: ['loharu', 'loharu junction', 'lhu'],
    direction: 'LOCAL_SHORT_RUN',
    kmFromCampus: 26,
  },
];

/** Resolve a free-text place ("del airport", "T3") to a hub id, or null. */
export function resolveHub(text: string): Hub | null {
  const needle = text.trim().toLowerCase();
  if (!needle) return null;
  let best: Hub | null = null;
  let bestLength = 0;
  for (const hub of HUBS) {
    const candidates = [hub.label, hub.id, ...hub.aliases];
    for (const candidate of candidates) {
      const key = candidate.toLowerCase();
      if (needle === key && key.length > bestLength) {
        best = hub;
        bestLength = key.length;
      } else if (needle.includes(key) && key.length > bestLength) {
        best = hub;
        bestLength = key.length;
      }
    }
  }
  return best;
}
