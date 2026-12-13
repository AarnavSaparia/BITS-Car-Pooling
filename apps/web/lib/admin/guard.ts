import 'server-only';
import { cookies } from 'next/headers';
import { adminEmails, getAdminAuth, isAdminConfigured } from '@/lib/firebase/admin';
import { SESSION_COOKIE } from '@/lib/auth/constants';

/**
 * Admin authorisation for route handlers.
 *
 * The Admin SDK bypasses security rules, so this function is the only thing
 * standing between "I typed /admin" and "I can delete accounts". It verifies the
 * session cookie with Firebase, checks the email against the server's
 * ADMIN_EMAILS, and returns the caller's identity for the audit log.
 *
 * It never trusts the browser: no client-supplied role, no client-supplied uid.
 */

export interface AdminIdentity {
  uid: string;
  email: string;
}

export class AdminAuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function requireAdmin(): Promise<AdminIdentity> {
  if (!isAdminConfigured()) {
    throw new AdminAuthError(
      'Admin actions need FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY. Until then the dashboard is read-only.',
      503,
    );
  }

  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  if (!session) throw new AdminAuthError('Not signed in.', 401);

  const auth = getAdminAuth();
  if (!auth) throw new AdminAuthError('Admin SDK unavailable.', 503);

  let decoded;
  try {
    decoded = await auth.verifySessionCookie(session, true);
  } catch {
    throw new AdminAuthError('Session is invalid or expired.', 401);
  }

  const email = (decoded.email ?? '').toLowerCase();
  if (!adminEmails().includes(email)) {
    throw new AdminAuthError('This account is not an admin.', 403);
  }

  return { uid: decoded.uid, email };
}
