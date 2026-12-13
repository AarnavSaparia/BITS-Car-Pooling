import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { redirect } from 'next/navigation';
import { adminEmails, getAdminAuth, isAdminConfigured } from '@/lib/firebase/admin';
import { SESSION_COOKIE } from '@/lib/auth/constants';

/**
 * Server-side gate for /admin.
 *
 * The client-side `AuthGate` is UX; this is the control. With Admin credentials
 * present, the session cookie is verified here, in Node, before any admin markup
 * is rendered — so typing /admin as a normal student redirects without the page
 * ever reaching them.
 *
 * Without Admin credentials (demo mode) there is nothing to verify against, so
 * this falls through to the client gate and the page shows its "demo mode"
 * banner. That is a documented, visible downgrade, not a silent one.
 */

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin' };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (isAdminConfigured()) {
    const store = await cookies();
    const session = store.get(SESSION_COOKIE)?.value;

    if (!session) redirect('/login?next=/admin');

    const auth = getAdminAuth();
    try {
      const decoded = await auth!.verifySessionCookie(session, true);
      const email = (decoded.email ?? '').toLowerCase();
      if (!adminEmails().includes(email)) redirect('/app');
    } catch {
      redirect('/login?next=/admin');
    }
  }

  return <AuthProvider>{children}</AuthProvider>;
}
