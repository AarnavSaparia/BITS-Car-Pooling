'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';

/**
 * Client-side gate for protected routes.
 *
 * This is the *second* gate. The first is the middleware, which refuses to even
 * serve /app or /admin without a session cookie. This one covers the gap while
 * Firebase is still resolving the user, and enforces the admin role.
 */

function LoadingShell({ label }: { label: string }) {
  return (
    <div className="grid min-h-[60svh] place-items-center px-6">
      <div className="flex items-center gap-3 rounded-full border border-rim bg-white/[0.04] px-4 py-2.5">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-sunshine/30 border-t-sunshine" />
        <span className="text-[11.5px] text-cloud/76">{label}</span>
      </div>
    </div>
  );
}

function ForbiddenPanel() {
  return (
    <div className="mx-auto grid min-h-[60svh] max-w-[520px] place-items-center px-6">
      <div className="w-full rounded-3xl border border-rim bg-charcoal p-6 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-danger/80">
          403 · not authorised
        </p>
        <h1 className="mt-3 text-[22px] font-semibold tracking-tight text-cloud">
          This area is for admins.
        </h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-cloud/70">
          Your account is verified, but it is not on the admin list. Ask an existing admin to add
          your email to <code className="text-cloud/82">ADMIN_EMAILS</code>.
        </p>
        <a
          href="/app"
          className="mt-5 inline-block rounded-xl bg-sunshine px-4 py-2.5 text-[12px] font-semibold text-graphite"
        >
          Back to the app
        </a>
      </div>
    </div>
  );
}

export function AuthGate({
  children,
  requireAdmin = false,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, loading, mode, role } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const signedIn = Boolean(user) || mode === 'demo';

  useEffect(() => {
    // Wait for both the Firebase listener and the session fetch. `loading` alone
    // is not enough: without Firebase config it flips to false immediately,
    // while `mode` is still 'unknown' — redirecting then would bounce a valid
    // demo session straight back to /login.
    if (loading || mode === 'unknown') return;
    if (!signedIn) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, mode, signedIn, router, pathname]);

  if (loading || mode === 'unknown') return <LoadingShell label="Checking your session…" />;
  if (!signedIn) return <LoadingShell label="Taking you to sign in…" />;

  if (requireAdmin) {
    // Demo mode is an explicit local bypass; a real session must carry the role.
    if (mode === 'admin' && role !== 'admin') return <ForbiddenPanel />;
  }

  return <>{children}</>;
}
