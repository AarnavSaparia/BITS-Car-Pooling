'use client';

import { Logo } from '@/components/brand/Logo';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, type Variants } from 'framer-motion';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';
import { GlassToast } from '@/components/ui/GlassToast';
import { MagneticGoogleButton } from '@/components/auth/MagneticGoogleButton';
import { useAuth } from '@/components/auth/AuthProvider';
import { ALLOWED_DOMAINS, PRIMARY_DOMAIN, allowedDomainLabel } from '@/lib/auth/domain';
import { IS_DEMO_AUTH_ENABLED } from '@/lib/auth/constants';
import { BUILD_STAMP } from '@/lib/build';

/**
 * Sign-in.
 *
 * Craft notes:
 *  - orbs fade in first, then the card scales 0.94 → 1 on a spring, then the
 *    emblem, headline, badge and CTA cascade in at a 60 ms stagger;
 *  - the CTA is magnetic, sweeps a specular band and morphs into a spinner;
 *  - a rejected domain produces a right-edge glass toast with a live countdown.
 */

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.18 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 14, filter: 'blur(6px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.55, ease: EASE },
  },
};

const card: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: 18 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 170, damping: 20, mass: 0.9, delay: 0.05 },
  },
};

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
      <path d="M12 3l7 3v5.5c0 4.2-2.9 7.4-7 8.5-4.1-1.1-7-4.3-7-8.5V6z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export default function LoginClient() {
  const { signIn, signOut, continueInDemoMode, loading, user, mode, error, configured, clearError } =
    useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') ?? '/app';

  const [busy, setBusy] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  // Already signed in (or in demo mode) → straight through.
  useEffect(() => {
    if (loading) return;
    if (user || mode === 'demo') router.replace(next.startsWith('/') ? next : '/app');
  }, [loading, user, mode, next, router]);

  // Any auth error becomes a toast, then clears from the provider.
  useEffect(() => {
    if (error) setToastOpen(true);
  }, [error]);

  const handleSignIn = async () => {
    setBusy(true);
    const result = await signIn();
    setBusy(false);
    // Hard navigation: the session cookie was just written, and a client-side
    // route change can race it — the middleware then bounces back to /login.
    if (result.ok) window.location.assign(result.next ?? next);
  };

  const rejection = Boolean(error && /not a BITS address/i.test(error));

  return (
    <main className="relative flex min-h-[100svh] flex-col overflow-hidden">
      <AmbientBackdrop />

      {/* Local orbs, tight behind the card: this is what the glass actually refracts. */}
      <motion.div
        aria-hidden
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, ease: EASE }}
        className="pointer-events-none absolute inset-0 z-0"
      >
        <div
          className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-[62%] -translate-y-[58%] animate-drift rounded-full blur-[70px]"
          style={{
            background:
              'radial-gradient(circle, rgba(91,140,255,0.34) 0%, rgba(91,140,255,0.10) 48%, transparent 70%)',
          }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-[380px] w-[380px] -translate-x-[28%] -translate-y-[38%] animate-drift-slow rounded-full blur-[80px]"
          style={{
            background:
              'radial-gradient(circle, rgba(126,168,255,0.24) 0%, rgba(120,200,255,0.06) 55%, transparent 72%)',
          }}
        />
      </motion.div>

      <div className="relative z-10 flex flex-1 flex-col">
        <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
          <Link href="/" aria-label="BITS Carpool home">
            <Logo size={34} />
          </Link>
          <Link
            href="/"
            className="text-[11px] text-cloud/66 underline decoration-cloud/20 underline-offset-4 transition-colors hover:text-cloud"
          >
            Back
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 pb-14">
          <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="w-full max-w-[452px]"
          >
            <motion.div variants={card}>
              <RefractiveGlassCard radius={32} className="p-6 sm:p-7">
                {/* Emblem */}
                <motion.div variants={item} className="flex items-center gap-3">
                  <div className="relative grid h-11 w-11 place-items-center rounded-[15px] border border-rim bg-white/[0.07]">
                    <span className="h-3 w-3 rounded-full bg-sunshine shadow-[0_0_18px_rgba(91,140,255,0.95)]" />
                    <span
                      aria-hidden
                      className="absolute inset-0 rounded-[15px] opacity-70"
                      style={{
                        background:
                          'conic-gradient(from 200deg, rgba(255,255,255,0.5), rgba(255,140,0,0.22), rgba(120,220,255,0.28), rgba(255,255,255,0.45))',
                        maskImage:
                          'radial-gradient(closest-side, transparent 72%, black 86%, transparent 100%)',
                        WebkitMaskImage:
                          'radial-gradient(closest-side, transparent 74%, black 88%, transparent 100%)',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cloud/62">
                    Sign in
                  </span>
                </motion.div>

                {/* Headline */}
                <motion.h1
                  variants={item}
                  className="mt-6 text-[clamp(1.75rem,4.6vw,2.25rem)] font-bold leading-[1.02] tracking-[-0.035em] text-cloud"
                >
                  Smart campus rides.
                  <br />
                  <span className="bg-gradient-to-r from-sunshine via-[#A9C4FF] to-sunshine bg-clip-text text-transparent">
                    Zero hassle.
                  </span>
                </motion.h1>

                <motion.p variants={item} className="mt-3.5 text-[12.5px] leading-relaxed text-cloud/80">
                  One tap with your campus Google account. Seats lock instantly inside a flexible
                  time window — no host approval, no group chat.
                </motion.p>

                {/* Verified-campus badge */}
                <motion.div variants={item} className="mt-5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sunshine/30 bg-sunshine/[0.12] px-2.5 py-1 text-[10px] font-semibold text-sunshine">
                    <ShieldIcon />
                    BITS Pilani exclusive
                    <span className="font-normal text-sunshine/60">{allowedDomainLabel()}</span>
                  </span>
                </motion.div>

                {/* CTA */}
                <motion.div variants={item} className="mt-5">
                  <MagneticGoogleButton onClick={handleSignIn} busy={busy || loading} />
                </motion.div>

                <motion.p variants={item} className="mt-3 text-center text-[10px] leading-relaxed text-cloud/66">
                  {ALLOWED_DOMAINS.length === 1 ? (
                    <>
                      Accounts outside <span className="text-cloud/74">@{PRIMARY_DOMAIN}</span> are
                      rejected after Google returns — the check is server-side.
                    </>
                  ) : (
                    <>
                      Only {ALLOWED_DOMAINS.map((domain) => `@${domain}`).join(', ')} accounts are
                      accepted. Verified on the server.
                    </>
                  )}
                </motion.p>

                {!configured ? (
                  <motion.p
                    variants={item}
                    className="mt-4 text-center text-[10.5px] leading-relaxed text-cloud/70"
                  >
                    Sign-in is being switched on. Please check back shortly.
                  </motion.p>
                ) : null}

                {IS_DEMO_AUTH_ENABLED ? (
                  <motion.div variants={item} className="mt-4 border-t border-white/[0.07] pt-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        continueInDemoMode();
                        router.replace(next);
                      }}
                      className="w-full rounded-xl border border-rim bg-white/[0.04] px-4 py-2.5 text-[11.5px] font-medium text-cloud/82 transition-colors hover:border-sunshine/40 hover:text-cloud"
                    >
                      Continue in demo mode
                    </button>
                    <p className="mt-2 text-center text-[9.5px] leading-relaxed text-cloud/52">
                      Dev bypass. Set{' '}
                      <code className="text-cloud/66">NEXT_PUBLIC_DEV_AUTH_BYPASS=false</code> before
                      deploying.
                    </p>
                  </motion.div>
                ) : null}

                {user ? (
                  <motion.button
                    variants={item}
                    type="button"
                    onClick={() => signOut()}
                    className="mt-3 w-full text-[10.5px] text-cloud/58 underline underline-offset-4 hover:text-cloud/76"
                  >
                    Sign out of {user.email}
                  </motion.button>
                ) : null}
              </RefractiveGlassCard>
            </motion.div>

            <motion.p
              variants={item}
              className="mt-4 px-2 text-center text-[9.5px] leading-relaxed text-cloud/62"
            >
              By continuing you agree to the{' '}
              <Link href="/terms" className="underline decoration-cloud/30 underline-offset-2 hover:text-cloud">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="underline decoration-cloud/30 underline-offset-2 hover:text-cloud">
                Privacy Policy
              </Link>
              . We read your name, email and photo from Google, nothing else.
            </motion.p>
          </motion.div>
        </div>

        <footer className="mx-auto flex w-full max-w-[1120px] flex-col items-center gap-1 px-5 pb-5 sm:flex-row sm:justify-between sm:px-8">
          <p className="text-[9.5px] text-cloud/52">{BUILD_STAMP}</p>
          <p className="text-[9.5px] text-cloud/48">Firebase Auth · HttpOnly session · CSP</p>
        </footer>
      </div>

      <GlassToast
        open={toastOpen && Boolean(error)}
        title={rejection ? 'Access restricted' : 'Sign-in failed'}
        message={error ?? ''}
        tone="error"
        duration={7000}
        onClose={() => {
          setToastOpen(false);
          clearError();
        }}
      />
    </main>
  );
}
