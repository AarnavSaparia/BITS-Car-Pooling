'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

/**
 * The guided tour.
 *
 * One line per stop, the rest of the screen dimmed, and the card follows the
 * element it is talking about — including when the element moves because a tab
 * changed or the page scrolled.
 *
 * A step whose target is missing on this screen is skipped rather than shown
 * pointing at nothing.
 */

export interface TourStep {
  target: string;
  title: string;
  text: string;
  tab?: string;
}

const PAD = 8;

export function Tour({
  steps,
  onTab,
  onDone,
}: {
  steps: TourStep[];
  onTab?: (tab: string) => void;
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const step = steps[index];

  const measure = useCallback(() => {
    if (!step) return;
    const element = document.querySelector(step.target);
    setRect(element ? element.getBoundingClientRect() : null);
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    if (step.tab && onTab) onTab(step.tab);
    // Let the tab switch paint before measuring.
    const timer = window.setTimeout(() => {
      const element = document.querySelector(step.target);
      element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      window.setTimeout(measure, 320);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [index, step, onTab, measure]);

  useEffect(() => {
    const onMove = () => measure();
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDone();
      if (event.key === 'Enter' || event.key === 'ArrowRight') {
        setIndex((current) => {
          if (current + 1 >= steps.length) {
            onDone();
            return current;
          }
          return current + 1;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [measure, onDone, steps.length]);

  if (!step) return null;

  const next = () => {
    if (index + 1 >= steps.length) onDone();
    else setIndex(index + 1);
  };

  // Card placement: under the element when there is room, above otherwise.
  const cardWidth = 320;
  const viewportW = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const viewportH = typeof window === 'undefined' ? 800 : window.innerHeight;

  let cardLeft = viewportW / 2 - cardWidth / 2;
  let cardTop = viewportH / 2 - 90;

  if (rect) {
    cardLeft = Math.min(Math.max(16, rect.left + rect.width / 2 - cardWidth / 2), viewportW - cardWidth - 16);
    const below = rect.bottom + 14;
    cardTop = below + 150 < viewportH ? below : Math.max(16, rect.top - 164);
  }

  return (
    <div className="fixed inset-0 z-[80]">
      {/* Dim everything except the target. */}
      <div
        className="pointer-events-none absolute rounded-xl transition-all duration-300"
        style={
          rect
            ? {
                top: rect.top - PAD,
                left: rect.left - PAD,
                width: rect.width + PAD * 2,
                height: rect.height + PAD * 2,
                boxShadow: '0 0 0 9999px rgba(4,6,12,0.82)',
                border: '1px solid rgba(91,140,255,0.55)',
              }
            : { inset: 0, boxShadow: '0 0 0 9999px rgba(4,6,12,0.82)' }
        }
      />

      <div
        className="absolute w-[320px] rounded-2xl border border-rim bg-[#0B0F19] p-4 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] transition-all duration-300"
        style={{ top: cardTop, left: cardLeft }}
        role="dialog"
        aria-live="polite"
      >
        <div className="flex items-center justify-between">
          <span className="text-[9.5px] uppercase tracking-[0.16em] text-sunshine">
            {index + 1} of {steps.length}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="text-[10px] text-cloud/45 hover:text-cloud"
          >
            Skip
          </button>
        </div>

        <p className="mt-2 text-[13px] font-semibold text-cloud">{step.title}</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-cloud/72">{step.text}</p>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-1">
            {steps.map((_, dot) => (
              <span
                key={dot}
                className={`h-1 rounded-full transition-all ${
                  dot === index ? 'w-4 bg-sunshine' : 'w-1 bg-white/20'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={next}
            className="rounded-lg bg-sunshine px-3 py-1.5 text-[11px] font-semibold text-graphite"
          >
            {index + 1 >= steps.length ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
