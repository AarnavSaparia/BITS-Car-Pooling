/**
 * Campuses.
 *
 * One institute, three campuses, three mail domains. Everything that needs to
 * know "which campus is this student from" reads it from here — the badge, the
 * ride card, the admin table — so Goa and Hyderabad are never second-class.
 */

export interface Campus {
  id: 'pilani' | 'goa' | 'hyderabad';
  label: string;
  short: string;
  domain: string;
  city: string;
}

export const CAMPUSES: Campus[] = [
  {
    id: 'pilani',
    label: 'BITS Pilani',
    short: 'Pilani',
    domain: 'pilani.bits-pilani.ac.in',
    city: 'Pilani, Rajasthan',
  },
  {
    id: 'goa',
    label: 'BITS Goa',
    short: 'Goa',
    domain: 'goa.bits-pilani.ac.in',
    city: 'Zuarinagar, Goa',
  },
  {
    id: 'hyderabad',
    label: 'BITS Hyderabad',
    short: 'Hyderabad',
    domain: 'hyderabad.bits-pilani.ac.in',
    city: 'Jawahar Nagar, Telangana',
  },
];

export const CAMPUS_DOMAINS = CAMPUSES.map((campus) => campus.domain);

/** Campus from a verified email, or null if the domain is not one of ours. */
export function campusFromEmail(email: string | null | undefined): Campus | null {
  if (!email) return null;
  const normalised = email.trim().toLowerCase();
  const at = normalised.indexOf('@');
  if (at < 1) return null;
  const domain = normalised.slice(at + 1);
  return CAMPUSES.find((campus) => campus.domain === domain) ?? null;
}

export function campusFromId(id: string | null | undefined): Campus | null {
  if (!id) return null;
  return CAMPUSES.find((campus) => campus.id === id) ?? null;
}

/**
 * A readable name when Google did not give us one.
 * "aarnav.saparia@…" → "Aarnav Saparia".
 */
export function nameFromEmail(email: string | null | undefined): string {
  if (!email) return 'Student';
  const local = email.split('@')[0] ?? '';
  const cleaned = local.replace(/\d+/g, ' ').replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Student';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '').slice(0, 2).toUpperCase();
  return `${(parts[0] ?? '').charAt(0)}${(parts[parts.length - 1] ?? '').charAt(0)}`.toUpperCase();
}
