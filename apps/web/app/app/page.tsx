'use client';

import { Logo } from '@/components/brand/Logo';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';
import { NotificationBell } from '@/components/app/NotificationBell';
import { RideAlerts } from '@/components/app/RideAlerts';
import { markTourSeen, subscribeMyProfile } from '@/lib/firebase/rides';
import { Tour, type TourStep } from '@/components/app/Tour';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { RefractiveGlassCard } from '@/components/glass/RefractiveGlassCard';
import { LiquidGlassBottomBar } from '@/components/nav/LiquidGlassBottomBar';
import { NAV_TABS, type TabId } from '@/components/nav/navItems';
import {
  AiDropPanel,
  ExplorePanel,
  MyRidesPanel,
  ProfilePanel,
} from '@/components/panels/Panels';
import { BUILD_STAMP } from '@/lib/build';

/**
 * Steps 1–2 surface.
 *
 * What is live here: the design tokens, the refractive glass engine and the
 * floating pill nav with the gliding lens. The four panels are scaffolding —
 * Step 3 wires the parser, Step 4 wires Supabase Realtime and the trip room.
 */

export default function Page() {
  const [tab, setTab] = useState<TabId>('explore');
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const { user, mode, role, signOut } = useAuth();
  const [tour, setTour] = useState(false);
  const tourDoneRef = useRef(false);

  // First visit only. Replay lives in Profile.
  useEffect(() => {
    if (!user) return;
    if (window.localStorage.getItem('pilot.tour.done')) return;
    let cancelled = false;
    const stop = subscribeMyProfile(user.uid, (profile) => {
      if (cancelled) return;
      if (profile?.tourSeenAt) {
        window.localStorage.setItem('pilot.tour.done', profile.tourSeenAt);
        return;
      }
      setTour(true);
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [user]);

  useEffect(() => {
    const replay = () => {
      tourDoneRef.current = false;
      setTour(true);
    };
    window.addEventListener('pilot:tour', replay);
    return () => window.removeEventListener('pilot:tour', replay);
  }, []);

  const TOUR: TourStep[] = [
    {
      target: '[data-tour="pilot"]',
      tab: 'ai-drop',
      title: 'Pilot is the front door',
      text: 'One line in plain English — "cab to Delhi T3 tomorrow at 5, 2 bags" — and it fills the whole form.',
    },
    {
      target: '[data-tour="draft"]',
      tab: 'ai-drop',
      title: 'Change anything by asking',
      text: 'Say "make it 6pm" or "2 seats" and Pilot edits the draft instead of starting over.',
    },
    {
      target: '[data-tour="boards"]',
      tab: 'explore',
      title: 'Two boards, one idea',
      text: 'Seats offered is what hosts post. Looking for a ride is for someone who needs one.',
    },
    {
      target: '[data-tour="search"]',
      tab: 'explore',
      title: 'Find yours in seconds',
      text: 'Search the route, narrow by Today or 3 days, sort by soonest, cheapest or most seats.',
    },
    {
      target: '[data-tour="bell"]',
      title: 'Notices live here',
      text: 'Campus announcements, admin messages, and alerts for rides you are watching.',
    },
    {
      target: '[data-tour="rides"]',
      tab: 'my-rides',
      title: 'Your rides and the thread',
      text: 'Every ride you host or join sits here. Chat unlocks the moment someone joins.',
    },
    {
      target: '[data-tour="profile"]',
      tab: 'profile',
      title: 'Your campus profile',
      text: 'Your name comes from Google. Replay this tour any time from here.',
    },
  ];
  const activeTab = NAV_TABS.find((item) => item.id === tab) ?? NAV_TABS[0]!;

  return (
    <>
      <AmbientBackdrop />
      <RideAlerts />

      {tour ? (
        <Tour
          steps={TOUR}
          onTab={(next) => setTab(next as TabId)}
          onDone={() => {
            window.localStorage.setItem('pilot.tour.done', new Date().toISOString());
            setTour(false);
            if (user) void markTourSeen(user.uid).catch(() => undefined);
          }}
        />
      ) : null}

      <div className="mx-auto w-full max-w-[1120px] px-5 pb-56 pt-6 sm:px-8 sm:pb-60 sm:pt-10">
        {/* Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Link href="/" aria-label="Back to the landing page">
              <Logo size={34} />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <span data-tour="bell">
              <NotificationBell />
            </span>
            <div className="flex items-center gap-2 rounded-full border border-rim bg-white/[0.04] px-3 py-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === 'admin' ? 'bg-success' : mode === 'demo' ? 'bg-warning' : 'bg-cloud/30'
                }`}
              />
              <span className="max-w-[190px] truncate text-[10.5px] font-medium text-cloud/80">
                {user?.email ?? (mode === 'demo' ? 'demo session' : '3 campuses · verified')}
              </span>
            </div>

            {mode === 'admin' && role === 'admin' ? (
              <Link
                href="/admin"
                className="rounded-full border border-rim bg-white/[0.04] px-3 py-1.5 text-[10.5px] font-medium text-cloud/80 transition-colors hover:border-sunshine/45 hover:text-cloud"
              >
                Admin
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => {
                void signOut();
              }}
              className="rounded-full border border-rim bg-white/[0.04] px-3 py-1.5 text-[10.5px] font-medium text-cloud/70 transition-colors hover:text-cloud"
            >
              Sign out
            </button>
          </div>
        </header>

        {/* Hero */}
        <section className="mt-12 sm:mt-16">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-sunshine/75">
            Live · Pilani · Goa · Hyderabad
          </p>
          <h1 className="mt-4 max-w-[16ch] text-[38px] font-bold leading-[1.04] tracking-[-0.03em] text-cloud sm:text-[58px]">
            Stop haggling in the group.
          </h1>
          <p className="mt-4 max-w-[52ch] text-[14.5px] leading-relaxed text-cloud/74">
            Say where and when, or drop a ticket. Seats lock instantly inside a flexible time
            window — no host approval, no forty-message thread, no &ldquo;anyone going to
            Delhi?&rdquo; at midnight.
          </p>

          {/* One entry point: Pilot lives in the AI Drop tab. A second input
              here just duplicated it and confused where to type. */}
          <button
            type="button"
            onClick={() => setTab('ai-drop')}
            className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-sunshine px-5 py-3 text-[13px] font-semibold text-graphite transition-transform duration-150 hover:-translate-y-[1px] active:translate-y-0"
          >
            Ask Pilot for a ride
          </button>
        </section>

        {/* Panel */}
        <section className="mt-9">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight text-cloud">
              {activeTab.label}
            </h2>
            <p className="text-[10.5px] text-cloud/58">{activeTab.hint}</p>
          </div>
          {tab === 'explore' ? (
            <ExplorePanel
              onCompose={(prefill) => {
                if (prefill) setPendingPrompt(prefill);
                setTab('ai-drop');
              }}
            />
          ) : tab === 'ai-drop' ? (
            <AiDropPanel
              initialPrompt={pendingPrompt ?? undefined}
              onPublished={() => {
                setPendingPrompt(null);
                setTab('explore');
              }}
            />
          ) : tab === 'my-rides' ? (
            <MyRidesPanel />
          ) : (
            <ProfilePanel />
          )}
        </section>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4">
          <p className="text-[10.5px] text-cloud/56">{BUILD_STAMP}</p>
          <nav className="flex flex-wrap items-center gap-4 text-[10.5px] text-cloud/65">
            <Link href="/terms" className="underline decoration-cloud/30 underline-offset-4 hover:text-cloud">
              Terms
            </Link>
            <Link href="/contact" className="underline decoration-cloud/30 underline-offset-4 hover:text-cloud">
              Contact
            </Link>
            <Link href="/privacy" className="underline decoration-cloud/30 underline-offset-4 hover:text-cloud">
              Privacy
            </Link>
            <span className="text-cloud/50">Live · Pilani · Goa · Hyderabad</span>
          </nav>
        </footer>
      </div>

      <LiquidGlassBottomBar active={tab} onChange={setTab} />
    </>
  );
}
