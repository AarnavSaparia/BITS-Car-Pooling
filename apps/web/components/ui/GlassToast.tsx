'use client';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Floating liquid-glass toast, anchored to the right edge.
 *
 * Used for the domain rejection, but it is generic: title, message, a countdown
 * bar that shrinks in real time, and an auto-dismiss that can be cancelled by
 * hovering (nobody likes a message that disappears while they are reading it).
 */

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

export interface GlassToastProps {
  open: boolean;
  title: string;
  message: string;
  tone?: 'error' | 'info';
  /** Milliseconds before it dismisses itself. */
  duration?: number;
  onClose: () => void;
}

export function GlassToast({
  open,
  title,
  message,
  tone = 'error',
  duration = 7000,
  onClose,
}: GlassToastProps) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const start = () => {
    clear();
    timer.current = setTimeout(onClose, duration);
  };

  useEffect(() => {
    if (!open) {
      clear();
      return;
    }
    start();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, duration]);

  const accent = tone === 'error' ? 'rgba(255,138,138,0.9)' : 'rgba(91,140,255,0.9)';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-end px-4 sm:px-6">
      <AnimatePresence>
        {open ? (
          <motion.div
            role="alert"
            aria-live="assertive"
            initial={{ opacity: 0, x: 40, scale: 0.96, filter: 'blur(8px)' }}
            animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: 32, scale: 0.97, filter: 'blur(6px)' }}
            transition={{ type: 'spring', stiffness: 260, damping: 26, mass: 0.8 }}
            onMouseEnter={clear}
            onMouseLeave={start}
            className="pointer-events-auto relative w-full max-w-[380px] overflow-hidden rounded-[20px] border"
            style={{
              borderColor: 'rgba(242,244,241,0.18)',
              background:
                'linear-gradient(150deg, rgba(242,244,241,0.10) 0%, rgba(9,13,22,0.88) 55%, rgba(9,13,22,0.96) 100%)',
              boxShadow:
                'inset 0 1px 0 rgba(237,241,247,0.22), 0 26px 60px -30px rgba(0,0,0,0.95)',
            }}
          >
            <div className="flex items-start gap-3 p-4 pr-9">
              <span
                aria-hidden
                className="mt-[3px] grid h-5 w-5 shrink-0 place-items-center rounded-full"
                style={{ background: 'rgba(255,138,138,0.16)', border: `1px solid ${accent}` }}
              >
                <span className="text-[11px] font-bold leading-none" style={{ color: accent }}>
                  !
                </span>
              </span>
              <div>
                <p className="text-[11.5px] font-semibold tracking-tight text-cloud">{title}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-cloud/76">{message}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Dismiss"
              className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full text-cloud/62 transition-colors hover:bg-white/10 hover:text-cloud"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>

            {/* Countdown: shrinks in real time, restarts on hover-out. */}
            <motion.div
              key={`${open}-${message}`}
              aria-hidden
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: duration / 1000, ease: 'linear' }}
              className="h-[2px] w-full origin-left"
              style={{ background: accent }}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
