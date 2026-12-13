/**
 * Ticket files: validate, then forget.
 *
 * A ticket is read once, by the parser, to pull the trip out of it. It is never
 * stored — not in Storage, not in Firestore. The bytes live in the request that
 * carries them and are gone when the response is written.
 *
 * So this module only validates. There is deliberately no upload function here;
 * adding one would turn a throwaway document into a liability.
 */

export const MAX_TICKET_BYTES = 5 * 1024 * 1024;

export const ALLOWED_TICKET_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;

/** Returns a human-readable problem, or null when the file is acceptable. */
export function validateTicket(file: File): string | null {
  if (!ALLOWED_TICKET_TYPES.includes(file.type as (typeof ALLOWED_TICKET_TYPES)[number])) {
    return 'Use a PNG, JPG, WebP or PDF — those are the only formats we parse.';
  }
  if (file.size > MAX_TICKET_BYTES) {
    return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`;
  }
  if (file.size === 0) return 'That file is empty.';
  return null;
}
