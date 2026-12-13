import { Logo } from '@/components/brand/Logo';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';
import { BUILD_STAMP } from '@/lib/build';

/**
 * Shared shell for the legal pages.
 *
 * Readability is the whole point here, so the body text is `text-cloud/80` on a
 * card that is deliberately darker than the rest of the app — small print at
 * 11px over a bright refraction is not acceptable.
 */
export function LegalShell({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="relative min-h-[100svh]">
      <AmbientBackdrop />

      <div className="relative z-10 mx-auto w-full max-w-[820px] px-5 py-8 sm:px-8 sm:py-12">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="BITS Carpool home">
            <Logo size={34} />
          </Link>
          <Link
            href="/app"
            className="rounded-full border border-rim bg-white/[0.05] px-3.5 py-1.5 text-[11.5px] font-medium text-cloud/80 transition-colors hover:border-sunshine/45 hover:text-cloud"
          >
            Open the app
          </Link>
        </header>

        <div className="mt-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sunshine/85">
            Last updated {updated}
          </p>
          <h1 className="mt-3 text-[clamp(1.9rem,4.6vw,2.8rem)] font-bold leading-[1.05] tracking-[-0.03em] text-cloud">
            {title}
          </h1>
          <p className="mt-3 max-w-[60ch] text-[13px] leading-relaxed text-cloud/82">{intro}</p>
        </div>

        <RefractiveGlassCard
          radius={26}
          className="mt-7 p-6 sm:p-8"
          style={{
            // A touch darker than the app surface: long-form reading first.
            background:
              'linear-gradient(160deg, rgba(9,13,22,0.55) 0%, rgba(7,10,18,0.72) 100%)',
          }}
        >
          <div className="space-y-6">{children}</div>
        </RefractiveGlassCard>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] pt-4">
          <p className="text-[11px] text-cloud/70">{BUILD_STAMP}</p>
          <nav className="flex gap-4 text-[11px] text-cloud/76">
            <Link href="/terms" className="underline decoration-cloud/25 underline-offset-4 hover:text-cloud">
              Terms of Service
            </Link>
            <Link href="/contact" className="hover:text-cloud">
              Contact
            </Link>
            <Link href="/privacy" className="underline decoration-cloud/25 underline-offset-4 hover:text-cloud">
              Privacy Policy
            </Link>
          </nav>
        </footer>
      </div>
    </main>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[13.5px] font-semibold tracking-tight text-cloud">{heading}</h2>
      <div className="mt-2 space-y-2 text-[12.5px] leading-[1.75] text-cloud/75">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-1 space-y-1.5">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2.5">
          <span className="mt-[8px] h-1 w-1 shrink-0 rounded-full bg-sunshine/70" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
