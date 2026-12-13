import Link from 'next/link';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';

/**
 * 404. Served for any unmatched route, and it is a real route so it renders
 * inside the normal layout (CSP nonce, fonts, glass defs all present).
 */
export default function NotFound() {
  return (
    <main className="relative">
      <AmbientBackdrop />
      <div className="relative z-10 mx-auto grid min-h-[100svh] w-full max-w-[720px] place-items-center px-5 py-16">
        <div className="w-full">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-sunshine/75">
            Error 404
          </p>
          <h1 className="mt-4 text-[clamp(2.4rem,7vw,4rem)] font-bold leading-[0.98] tracking-[-0.04em] text-cloud">
            This stop doesn&rsquo;t exist.
          </h1>
          <p className="mt-4 max-w-[44ch] text-[14px] leading-relaxed text-cloud/70">
            The page you asked for was never built, or the ride it pointed at has been cancelled.
            Nothing was charged and no seat was held.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-2xl bg-sunshine px-5 py-3 text-[13px] font-semibold text-graphite transition-transform duration-150 hover:-translate-y-[1px]"
            >
              Back to the start
            </Link>
            <Link
              href="/app"
              className="rounded-2xl border border-rim bg-white/[0.04] px-5 py-3 text-[13px] font-medium text-cloud/75 transition-colors hover:border-rim-accent hover:text-cloud"
            >
              Open live rides
            </Link>
          </div>

          <p className="mt-10 text-[10.5px] text-cloud/52">
            If a link on the site sent you here, that is a bug — the URL is worth reporting.
          </p>
        </div>
      </div>
    </main>
  );
}
