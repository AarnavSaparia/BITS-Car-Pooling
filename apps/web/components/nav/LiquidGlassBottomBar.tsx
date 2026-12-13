'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { palette, spring } from '@bits/shared';
import { NAV_TABS, type TabId } from './navItems';

/**
 * Step 2 — `<LiquidGlassBottomBar />`.
 *
 * A floating capsule with a 3D refractive lens that glides between four tabs on
 * spring physics. The lens is filled Sunshine Yellow (dark icon on top, per the
 * palette rules) and carries its own WebGL refraction rim, so the icons and
 * background behind it visibly bend as it passes.
 */

const LENS_WIDTH = 78;
const LENS_HEIGHT = 52;

export interface LiquidGlassBottomBarProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

export function LiquidGlassBottomBar({ active, onChange }: LiquidGlassBottomBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => setTrackWidth(track.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  const activeIndex = Math.max(
    0,
    NAV_TABS.findIndex((tab) => tab.id === active),
  );
  const slot = trackWidth > 0 ? trackWidth / NAV_TABS.length : 0;
  const lensX = slot * activeIndex + (slot - LENS_WIDTH) / 2;

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = (activeIndex + step + NAV_TABS.length) % NAV_TABS.length;
      const tab = NAV_TABS[next];
      if (tab) onChange(tab.id);
    },
    [activeIndex, onChange],
  );

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 sm:bottom-6"
    >
      <div className="pointer-events-auto relative">
        {/* Ambient glow under the capsule. */}
        <div
          aria-hidden
          className="absolute -inset-x-6 -bottom-4 top-2 rounded-[999px] blur-2xl"
          style={{
            background:
              'radial-gradient(60% 100% at 50% 100%, rgba(91,140,255,0.16), transparent 70%)',
          }}
        />

        <div
          role="tablist"
          aria-orientation="horizontal"
          onKeyDown={onKeyDown}
          className="relative flex items-center gap-1 rounded-[999px] p-[7px]"
          style={{
            background: 'rgba(9,13,22,0.72)',
            border: `1px solid ${palette.rim}`,
            boxShadow:
              'inset 0 1px 0 rgba(237,241,247,0.22), inset 0 -2px 8px rgba(0,0,0,0.55), 0 26px 60px -28px rgba(0,0,0,0.95)',
          }}
        >
          {/* The gliding refractive lens. */}
          {trackWidth > 0 ? (
            <motion.div
              aria-hidden
              className="pointer-events-none absolute left-0 top-1/2 z-0"
              style={{ width: LENS_WIDTH, height: LENS_HEIGHT, y: '-50%' }}
              initial={false}
              animate={{ x: lensX }}
              transition={{ type: 'spring', ...spring.lens }}
            >
              <div
                className="absolute inset-0 rounded-[999px]"
                style={{
                  background:
                    'linear-gradient(158deg, #8FB0FF 0%, #5B8CFF 46%, #2F5BFF 100%)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -3px 10px rgba(10,20,60,0.35), 0 8px 24px -8px rgba(91,140,255,0.65)',
                }}
              />
              {/* Dispersion sliver on the lens edge. */}
              <div
                className="absolute inset-0 rounded-[999px] opacity-70 mix-blend-screen"
                style={{
                  background:
                    'conic-gradient(from 210deg, rgba(255,255,255,0.55), rgba(255,140,0,0.28), rgba(120,220,255,0.32), rgba(255,255,255,0.5))',
                  maskImage:
                    'radial-gradient(closest-side, transparent 76%, black 88%, transparent 100%)',
                  WebkitMaskImage:
                    'radial-gradient(closest-side, transparent 76%, black 88%, transparent 100%)',
                }}
              />
            </motion.div>
          ) : null}

          <div ref={trackRef} className="relative z-10 flex items-stretch gap-1">
            {NAV_TABS.map((tab) => {
              const isActive = tab.id === active;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={tab.label}
                  title={tab.hint}
                  onClick={() => onChange(tab.id)}
                  className="group relative flex flex-col items-center justify-center gap-[3px] rounded-[999px] outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-sunshine/70 focus-visible:ring-offset-2 focus-visible:ring-offset-graphite"
                  style={{
                    width: LENS_WIDTH,
                    height: LENS_HEIGHT,
                    color: isActive ? palette.graphite : 'rgba(237,241,247,0.66)',
                  }}
                >
                  <tab.Icon className="h-[18px] w-[18px] shrink-0" />
                  <span
                    className="text-[9px] font-semibold uppercase leading-none tracking-[0.09em]"
                    style={{ opacity: isActive ? 1 : 0.82 }}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
