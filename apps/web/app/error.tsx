'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/**
 * Route-level error boundary (500). Catches anything a page throws during
 * render, and offers `reset()` so a transient failure does not need a reload.
 *
 * The digest is the only detail Next exposes in production — it is enough to
 * match a client report against a server log line.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Replace with a real sink (Sentry, Cloud Logging) in Step 4.
    console.error('[route-error]', error.digest ?? error.message);
  }, [error]);

  return (
    <main className="relative grid min-h-[100svh] place-items-center bg-graphite px-5 py-16">
      <div className="w-full max-w-[720px]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-danger/80">
          Error 500
        </p>
        <h1 className="mt-4 text-[clamp(2.2rem,6vw,3.6rem)] font-bold leading-[1] tracking-[-0.04em] text-cloud">
          The cab broke down, not your booking.
        </h1>
        <p className="mt-4 max-w-[46ch] text-[14px] leading-relaxed text-cloud/70">
          Something failed while rendering this screen. Nothing was locked, charged or cancelled —
          try again, and if it keeps failing send the reference below.
        </p>

        {error.digest ? (
          <p className="mt-5 inline-block rounded-xl border border-rim bg-black/30 px-3 py-2 font-mono text-[11px] text-cloud/66">
            ref {error.digest}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-2xl bg-sunshine px-5 py-3 text-[13px] font-semibold text-graphite transition-transform duration-150 hover:-translate-y-[1px]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-2xl border border-rim bg-white/[0.04] px-5 py-3 text-[13px] font-medium text-cloud/75 transition-colors hover:border-rim-accent hover:text-cloud"
          >
            Back to the start
          </Link>
        </div>
      </div>
    </main>
  );
}
