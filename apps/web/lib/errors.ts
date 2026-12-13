/**
 * What the user sees when something is wrong.
 *
 * Rules: no environment variable names, no stack traces, no "configure X in
 * .env.local". A student cannot act on any of that. The technical detail stays
 * in the server log and the audit trail, where the operator can act on it.
 */

export type ErrorCode =
  | 'sign_in_unavailable'
  | 'session_expired'
  | 'too_many_attempts'
  | 'wrong_domain'
  | 'sign_in_failed'
  | 'assistant_unavailable'
  | 'assistant_failed'
  | 'file_too_large'
  | 'file_type'
  | 'admin_unavailable'
  | 'not_allowed'
  | 'no_access'
  | 'generic';

interface Copy {
  title: string;
  message: string;
}

const COPY: Record<ErrorCode, Copy> = {
  sign_in_unavailable: {
    title: 'Sign-in is not ready yet',
    message: 'We are finishing setup on our side. Please try again a little later.',
  },
  session_expired: {
    title: 'Session timed out',
    message: 'Reload the page and sign in again — nothing was lost.',
  },
  too_many_attempts: {
    title: 'Too many attempts',
    message: 'Give it a minute, then try once more.',
  },
  wrong_domain: {
    title: 'Access restricted',
    message: 'That account is not a BITS address. Sign in with your official campus Google account.',
  },
  sign_in_failed: {
    title: 'Sign-in failed',
    message: 'We could not complete sign-in. Check your connection and try again.',
  },
  assistant_unavailable: {
    title: 'Assistant unavailable',
    message: 'The assistant is taking a break. You can still fill the ride in by hand.',
  },
  assistant_failed: {
    title: "Couldn't read that",
    message: 'Try rephrasing, or fill the fields yourself — both work.',
  },
  file_too_large: {
    title: 'File too large',
    message: 'That file is over 5 MB. Try a smaller screenshot.',
  },
  file_type: {
    title: 'Unsupported file',
    message: 'Use a PNG, JPG, WebP or PDF.',
  },
  admin_unavailable: {
    title: 'Admin tools unavailable',
    message: 'They are not enabled on this deployment yet. Everything above is read-only.',
  },
  not_allowed: {
    title: 'Not allowed',
    message: 'You do not have access to that.',
  },
  generic: {
    title: 'Something went wrong',
    message: 'That did not work. Try again in a moment.',
  },
  no_access: {
    title: 'No access yet',
    message: 'Your account does not have access to this data yet. If you just signed up, try again in a minute.',
  },
};

export function userFacing(code: ErrorCode): Copy {
  return COPY[code];
}

/**
 * Map a server error code to copy. The API sends `{ error: 'code' }`; unknown
 * codes fall back to the generic message rather than leaking whatever string
 * the server happened to produce.
 */
export function fromServerCode(code: string | undefined): Copy {
  if (!code) return COPY.generic;
  const known = Object.keys(COPY) as ErrorCode[];
  const match = known.find((key) => key === code);
  return match ? COPY[match] : COPY.generic;
}
