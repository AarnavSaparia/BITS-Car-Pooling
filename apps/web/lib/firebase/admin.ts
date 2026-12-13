/**
 * Firebase Admin SDK — server only. Never import this from a client component.
 *
 * Used for exactly one thing today: verifying an ID token and minting an
 * HttpOnly session cookie, so the middleware can gate /app and /admin without
 * trusting anything the browser says.
 *
 * Without `FIREBASE_ADMIN_*` env vars this module reports "not configured" and
 * the app falls back to demo mode (client-side gate only). That is a deliberate,
 * visible downgrade — the login page says so on screen.
 */

import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { SESSION_COOKIE, DEMO_SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from '../auth/constants';

export { SESSION_COOKIE, DEMO_SESSION_COOKIE, SESSION_MAX_AGE_SECONDS };

interface AdminCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function clean(value: string | undefined): string {
  return (value ?? '').trim().replace(/^["']+|["']+$/g, '').trim();
}

function credentials(): AdminCredentials | null {
  const projectId = clean(process.env.FIREBASE_ADMIN_PROJECT_ID);
  const clientEmail = clean(process.env.FIREBASE_ADMIN_CLIENT_EMAIL);
  const privateKey = clean(process.env.FIREBASE_ADMIN_PRIVATE_KEY).replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) return null;
  return { projectId, clientEmail, privateKey };
}

export function isAdminConfigured(): boolean {
  return credentials() !== null;
}

function adminApp(): App | null {
  const creds = credentials();
  if (!creds) return null;

  const existing = getApps().find((candidate) => candidate.name === 'bits-admin');
  if (existing) return existing;

  return initializeApp(
    {
      credential: cert({
        projectId: creds.projectId,
        clientEmail: creds.clientEmail,
        privateKey: creds.privateKey,
      }),
    },
    'bits-admin',
  );
}

export function getAdminAuth(): Auth | null {
  const instance = adminApp();
  return instance ? getAuth(instance) : null;
}

/**
 * Admin Firestore bypasses security rules by design — every write that uses it
 * must be authorised in the route handler first (see lib/admin/guard.ts).
 */
export function getAdminFirestore(): Firestore | null {
  const instance = adminApp();
  return instance ? getFirestore(instance) : null;
}

/**
 * Server-side source of truth for who is an admin: ADMIN_EMAILS plus the owner
 * exception list. Owners are admins by definition — that is the whole point of
 * the exception, and it is why the list is kept to one or two addresses.
 */
export function adminEmails(): string[] {
  const configured = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  const owners = (process.env.NEXT_PUBLIC_OWNER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(new Set([...configured, ...owners]));
}
