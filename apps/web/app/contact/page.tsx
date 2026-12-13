import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalShell } from '@/components/legal/LegalShell';

export const metadata: Metadata = { title: 'Contact' };

/**
 * Contact.
 *
 * One address, plainly stated — no form, because a form needs a mail provider
 * and a queue nobody is watching. A mailto link lands in an inbox that is
 * actually read.
 */

const EMAIL = 'saparia2008@gmail.com';

export default function ContactPage() {
  return (
    <LegalShell
      title="Contact us"
      updated="13 December 2026"
      intro="One address, read by the person who built this. No ticket queue, no bot."
    >
      <div className="rounded-2xl border border-rim bg-black/25 p-5">
        <p className="text-[10px] uppercase tracking-[0.16em] text-cloud/55">Email</p>
        <a
          href={`mailto:${EMAIL}?subject=BITS%20Carpool%20support`}
          className="mt-1 block text-[18px] font-semibold text-sunshine underline decoration-sunshine/30 underline-offset-4"
        >
          {EMAIL}
        </a>
        <p className="mt-2 text-[12px] leading-relaxed text-cloud/70">
          Use it for anything: a bug, a ride that went wrong, a campus that should be added, or
          an account you want deleted.
        </p>
      </div>

      <h2>What to include</h2>
      <ul>
        <li>The email you signed in with, so the account can be found.</li>
        <li>What you did, and what happened instead.</li>
        <li>A screenshot if the screen looked wrong.</li>
        <li>For a ride problem: the route and roughly what time it was.</li>
      </ul>

      <h2>How fast</h2>
      <p>
        Usually within a day. If a trip felt unsafe, say so in the subject line — those get read
        first.
      </p>

      <h2>Reporting inside the app</h2>
      <p>
        For anything about a specific ride, use <strong>My Rides → Report</strong> instead. It
        attaches the ride and the other student automatically, which is faster than describing it
        by email.
      </p>

      <p className="mt-8 text-[11px] text-cloud/55">
        See also the{' '}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </LegalShell>
  );
}
