'use client';

import { Lockup, Logo } from '@/components/brand/Logo';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';
import { TiltCard } from '@/components/landing/TiltCard';
import { BUILD_STAMP } from '@/lib/build';
import { CAMPUSES } from '@bits/shared';

/**
 * Landing page.
 *
 * Three motion layers, back to front:
 *   1. the ambient orb field (CSS, static-ish)
 *   2. the Three.js pane field — pointer + scroll + time
 *   3. the DOM, revealed with blur-up on scroll and tilted with the pointer
 *
 * Everything degrades: no WebGL still gives a readable page, and reduced motion
 * freezes the scene instead of removing it.
 */

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

const reveal = {
  initial: { opacity: 0, y: 28, filter: 'blur(10px)' },
  whileInView: { opacity: 1, y: 0, filter: 'blur(0px)' },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.85, ease: EASE },
};

const STEPS = [
  {
    index: '01',
    title: 'Say it once',
    body: 'One sentence, a pasted WhatsApp message, or a flight ticket screenshot. The parser fills every field — you check the chips and publish.',
  },
  {
    index: '02',
    title: 'Matched inside a window',
    body: 'Seats are matched by overlapping time windows (±90 min, not an exact minute), route, free seats and how much boot your bags need.',
  },
  {
    index: '03',
    title: 'Locked, split, gone',
    body: 'The seat locks instantly — no host approval queue. The fare splits to the rupee and one tap opens WhatsApp with the whole plan written out.',
  },
];

export default function LandingPage() {
  return (
    <main className="relative">
      <AmbientBackdrop />

      <div className="relative z-10">
        {/* ------------------------------------------------ hero */}
        <section className="relative mx-auto flex min-h-[100svh] w-full max-w-[1120px] flex-col px-5 pb-16 pt-6 sm:px-8 sm:pt-8">
          <header className="flex items-center justify-between gap-4">
            <Logo size={36} />

            <Link
              href="/app"
              className="rounded-full border border-rim bg-white/[0.05] px-3.5 py-1.5 text-[11.5px] font-medium text-cloud/75 transition-colors hover:border-sunshine/40 hover:text-cloud"
            >
              Enter the app
            </Link>
          </header>

          <div className="flex flex-1 items-center">
            <div className="grid w-full items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
              {/* Copy */}
              <div>
                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: EASE }}
                  className="text-[10px] font-semibold uppercase tracking-[0.24em] text-sunshine/80"
                >
                  BITS Pilani · carpool &amp; travel matchmaking
                </motion.p>

                <motion.h1
                  initial={{ opacity: 0, y: 26, filter: 'blur(14px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 1.05, delay: 0.08, ease: EASE }}
                  className="mt-5 text-[clamp(2.6rem,6.4vw,4.35rem)] font-bold leading-[0.98] tracking-[-0.035em] text-cloud"
                >
                  Catch the cab.
                  <br />
                  <span className="bg-gradient-to-r from-sunshine via-[#A9C4FF] to-sunshine bg-clip-text text-transparent">
                    Not the group chat.
                  </span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, delay: 0.24, ease: EASE }}
                  className="mt-6 max-w-[46ch] text-[15px] leading-relaxed text-cloud/74"
                >
                  The SU App makes you wait for a host to wake up. WhatsApp makes you read 200
                  messages to find one seat. Say where and when — or drop a ticket — and the
                  match happens in seconds.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, delay: 0.36, ease: EASE }}
                  className="mt-8 flex flex-wrap items-center gap-3"
                >
                  <Link
                    href="/app"
                    className="group inline-flex items-center gap-2 rounded-2xl bg-sunshine px-5 py-3.5 text-[13.5px] font-semibold text-graphite shadow-[0_18px_40px_-18px_rgba(91,140,255,0.8)] transition-transform duration-200 hover:-translate-y-[2px]"
                  >
                    Enter the app
                    <span className="transition-transform duration-200 group-hover:translate-x-1">
                      →
                    </span>
                  </Link>
                  <a
                    href="#how"
                    className="inline-flex items-center gap-2 rounded-2xl border border-rim bg-white/[0.04] px-5 py-3.5 text-[13.5px] font-medium text-cloud/75 transition-colors hover:border-rim-accent hover:text-cloud"
                  >
                    How it works
                  </a>
                </motion.div>

                <motion.ul
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 1, delay: 0.55 }}
                  className="mt-9 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-cloud/62"
                >
                  <li>±90 min flexible windows</li>
                  <li className="text-cloud/48">·</li>
                  <li>1-tap WhatsApp fare split</li>
                  <li className="text-cloud/48">·</li>
                  <li>Pilani · Goa · Hyderabad</li>
                </motion.ul>
              </div>

              {/* Floating 3D match card */}
              <motion.div
                initial={{ opacity: 0, y: 40, rotateX: -12 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 1.2, delay: 0.35, ease: EASE }}
                className="hidden lg:block"
              >
                <TiltCard max={11} perspective={1200}>
                  <RefractiveGlassCard radius={30} className="p-5">
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-sunshine/80">
                      How a seat locks
                    </p>

                    <div className="mt-4 space-y-3">
                      {[
                        { step: '01', label: 'Route', value: 'Pilani Campus → Delhi T3' },
                        { step: '02', label: 'Window', value: 'Leaves 17:00, ±90 min' },
                        { step: '03', label: 'Split', value: 'Whole fare ÷ riders, rounded to ₹10' },
                      ].map((row) => (
                        <div
                          key={row.step}
                          className="flex items-baseline justify-between gap-3 rounded-xl border border-rim bg-black/20 px-3 py-2.5"
                        >
                          <span className="text-[10px] font-semibold tracking-[0.16em] text-sunshine/60">
                            {row.step}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-cloud/58">
                            {row.label}
                          </span>
                          <span className="flex-1 text-right text-[11.5px] text-cloud/75">
                            {row.value}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-xl bg-sunshine px-4 py-2.5">
                      <span className="text-[12px] font-semibold text-graphite">
                        Seat locks instantly
                      </span>
                      <span className="text-[11px] font-semibold text-graphite/70">
                        no host approval
                      </span>
                    </div>
                  </RefractiveGlassCard>
                </TiltCard>
              </motion.div>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.1, duration: 1 }}
            className="mt-10 flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-cloud/56"
          >
            <span className="h-8 w-px bg-gradient-to-b from-cloud/40 to-transparent" />
            Scroll
          </motion.div>
        </section>

        {/* ------------------------------------------------ how */}
        <section id="how" className="mx-auto w-full max-w-[1120px] px-5 py-20 sm:px-8 sm:py-28">
          <motion.div {...reveal} className="max-w-[52ch]">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-sunshine/75">
              Three steps, no thread
            </p>
            <h2 className="mt-4 text-[clamp(1.9rem,3.6vw,2.9rem)] font-bold leading-[1.05] tracking-[-0.03em] text-cloud">
              Everything the group chat does badly, done once.
            </h2>
          </motion.div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <motion.div
                key={step.index}
                {...reveal}
                transition={{ ...reveal.transition, delay: index * 0.08 }}
              >
                <TiltCard max={7}>
                  <RefractiveGlassCard radius={24} className="h-full p-5">
                    <span className="text-[11px] font-semibold tracking-[0.2em] text-sunshine/60">
                      {step.index}
                    </span>
                    <h3 className="mt-3 text-[17px] font-semibold tracking-tight text-cloud">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-cloud/70">{step.body}</p>
                  </RefractiveGlassCard>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------ campuses */}
        <section className="mx-auto w-full max-w-[1120px] px-5 pb-20 sm:px-8 sm:pb-28">
          <motion.div {...reveal} className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-sunshine/75">
                Three campuses
              </p>
              <h2 className="mt-4 text-[clamp(1.7rem,3vw,2.4rem)] font-bold tracking-[-0.03em] text-cloud">
                Pilani, Goa and Hyderabad — same app
              </h2>
            </div>
            <Link
              href="/app"
              className="text-[12px] font-medium text-cloud/70 underline decoration-cloud/20 underline-offset-4 transition-colors hover:text-cloud"
            >
              Open the live feed →
            </Link>
          </motion.div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {CAMPUSES.map((campus, index) => (
              <motion.div
                key={campus.id}
                {...reveal}
                transition={{ ...reveal.transition, delay: index * 0.07 }}
              >
                <RefractiveGlassCard radius={20} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    {/* Solid fill, not a tint: a tinted chip disappears where the
                        glass refraction is brightest (Hyderabad was unreadable). */}
                    <span className="rounded-full bg-sunshine px-2.5 py-[3px] text-[10px] font-bold text-graphite">
                      {campus.short}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-cloud/58">
                      verified
                    </span>
                  </div>
                  <p className="mt-2.5 text-[14px] font-semibold leading-snug text-cloud">
                    {campus.label}
                  </p>
                  <p className="mt-1 text-[11.5px] text-cloud/74">{campus.city}</p>
                  <p className="mt-3 break-all text-[10.5px] text-cloud/58">
                    @{campus.domain}
                  </p>
                </RefractiveGlassCard>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------ cta */}
        <section className="mx-auto w-full max-w-[1120px] px-5 pb-24 sm:px-8">
          <motion.div {...reveal}>
            <RefractiveGlassCard tier="heavy" refract radius={32} className="overflow-hidden p-8 sm:p-12">
              <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
                <div>
                  <h2 className="max-w-[22ch] text-[clamp(1.7rem,3.2vw,2.5rem)] font-bold leading-[1.05] tracking-[-0.03em] text-cloud">
                    Your seat is already moving.
                  </h2>
                  <p className="mt-3 max-w-[46ch] text-[13px] leading-relaxed text-cloud/70">
                    Sign in with your campus Google account, drop one sentence, and you are in a
                    cab before the group chat finishes typing.
                  </p>
                </div>
                <Link
                  href="/app"
                  className="shrink-0 rounded-2xl bg-sunshine px-6 py-3.5 text-[13.5px] font-semibold text-graphite transition-transform duration-200 hover:-translate-y-[2px]"
                >
                  Enter the app →
                </Link>
              </div>
            </RefractiveGlassCard>
          </motion.div>
        </section>

        <footer className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] px-5 py-7 sm:px-8">
          <Lockup width={116} />
          <p className="text-[10.5px] text-cloud/56">{BUILD_STAMP}</p>
          <nav className="flex flex-wrap items-center gap-4 text-[10.5px] text-cloud/65">
            <a href="/terms" className="underline decoration-cloud/30 underline-offset-4 hover:text-cloud">
              Terms
            </a>
            <a href="/privacy" className="underline decoration-cloud/30 underline-offset-4 hover:text-cloud">
              Privacy
            </a>
            <span className="text-cloud/50">Live · Pilani · Goa · Hyderabad</span>
          </nav>
        </footer>
      </div>
    </main>
  );
}
