/**
 * Who is allowed in.
 *
 * One rule, applied in three places (client gate, session route, admin check):
 * the verified email must be on one of the campus domains. Keeping it in one
 * function means the client cannot drift from the server.
 *
 * Multi-campus is config, not code: set `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS` to a
 * comma-separated list (`pilani.bits-pilani.ac.in,goa.bits-pilani.ac.in`). The
 * first entry is the primary — it is what the `hd` hint and the UI copy use.
 */

const RAW =
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS ??
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN ??
  // All three campuses by default: same institute, same rules.
  'pilani.bits-pilani.ac.in,goa.bits-pilani.ac.in,hyderabad.bits-pilani.ac.in';

export const ALLOWED_DOMAINS: string[] = RAW.split(',')
  .map((domain) => domain.trim().toLowerCase())
  .filter(Boolean);

/** Used for the `hd` hint, the badge and the rejection copy. */
export const PRIMARY_DOMAIN = ALLOWED_DOMAINS[0] ?? 'pilani.bits-pilani.ac.in';

/** Back-compat alias: the primary domain. */
export const ALLOWED_DOMAIN = PRIMARY_DOMAIN;

/**
 * Founder accounts — the one documented exception to the campus-domain rule.
 *
 * A personal address here can sign in *and* is treated as an admin. It is
 * public on purpose (`NEXT_PUBLIC_*`) because the browser has to know before it
 * opens the Google popup; the server re-checks the same list, and that is the
 * check that counts. Every use is written to the audit log.
 *
 * Keep this list to people who genuinely cannot hold a campus account.
 */
export const OWNER_EMAILS: string[] = (process.env.NEXT_PUBLIC_OWNER_EMAILS ?? '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return OWNER_EMAILS.includes(email.trim().toLowerCase());
}

/**
 * Exact domain match, after the last `@`.
 *
 * Deliberately not `endsWith`: `a@pilani.bits-pilani.ac.in.evil.com` must fail, and
 * a naive suffix check would let it through. Two `@` characters is malformed, so
 * that is rejected outright rather than silently reading the last segment.
 */
export function isCampusEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalised = email.trim().toLowerCase();
  const at = normalised.indexOf('@');
  if (at < 1) return false;
  if (normalised.indexOf('@', at + 1) !== -1) return false;
  const domain = normalised.slice(at + 1);
  return domain.length > 0 && ALLOWED_DOMAINS.includes(domain);
}

/**
 * The gate the app actually uses: a campus address, or an explicit owner.
 * `isCampusEmail` stays separate because Firestore rules and the campus badge
 * must keep meaning "is a student".
 */
export function isAllowedEmail(email: string | null | undefined): boolean {
  return isCampusEmail(email) || isOwnerEmail(email);
}

/** Human copy for the rejection toast. */
export function domainRejectionMessage(email?: string | null): string {
  if (isOwnerEmail(email)) return '';
  const list =
    ALLOWED_DOMAINS.length === 1
      ? `@${ALLOWED_DOMAINS[0]}`
      : ALLOWED_DOMAINS.map((domain) => `@${domain}`).join(' or ');
  const who = email ? `${email} is not` : 'That account is not';
  return `${who} a BITS address. Sign in with your official ${list} email ID.`;
}

/** Badge copy: one domain reads cleanly, several are abbreviated. */
export function allowedDomainLabel(): string {
  if (ALLOWED_DOMAINS.length === 1) return `@${ALLOWED_DOMAINS[0]}`;
  return `${ALLOWED_DOMAINS.length} campus domains`;
}
