'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';

/**
 * The one CTA on the page.
 *
 * Three behaviours, all spring-driven:
 *  - magnetic: the button leans toward the pointer, up to 7px, and settles back;
 *  - specular sweep: a bright band crosses the yellow surface on hover / tap,
 *    which is what makes a flat pill read as a physical, lit object;
 *  - loading morph: the label is replaced by a refractive ring spinner in place,
 *    no layout jump, because both states share the same box.
 */

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="h-[17px] w-[17px] shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.4 17.6 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.1 24.6c0-1.6-.1-2.8-.4-4.1H24v8.4h12.6c-.3 2.1-1.6 5.2-4.7 7.3l7.6 5.9c4.5-4.2 6.6-10.3 6.6-17.5z"
      />
      <path
        fill="#FBBC05"
        d="M10.4 28.7c-.5-1.5-.8-3.1-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.8-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.2 0 11.5-2 15.5-5.6l-7.6-5.9c-2.1 1.4-4.8 2.4-7.9 2.4-6.4 0-11.7-3.9-13.6-9.3l-7.8 6.1C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

export function MagneticGoogleButton({
  onClick,
  busy,
  label = 'Continue with BITS Google',
}: {
  onClick: () => void;
  busy: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.4 });
  const [hovered, setHovered] = useState(false);

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    rawX.set(Math.max(-1, Math.min(1, dx)) * 7);
    rawY.set(Math.max(-1, Math.min(1, dy)) * 5);
  };

  const reset = () => {
    rawX.set(0);
    rawY.set(0);
    setHovered(false);
  };

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={busy}
      onPointerMove={onPointerMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={reset}
      style={{ x, y }}
      whileTap={{ scale: 0.975 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      className="group relative flex h-[54px] w-full items-center justify-center gap-2.5 overflow-hidden rounded-full text-[13.5px] font-semibold text-graphite disabled:cursor-progress"
      // Filled Sunshine Yellow with dark text, per the palette rules.
    >
      <span
        aria-hidden
        className="absolute inset-0 rounded-full"
        style={{
          background: 'linear-gradient(158deg, #8FB0FF 0%, #5B8CFF 48%, #2F5BFF 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -3px 10px rgba(120,70,0,0.28), 0 14px 34px -14px rgba(91,140,255,0.75)',
        }}
      />

      {/* Specular sweep — crosses the surface on hover, repeats while loading. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-14deg] rounded-full bg-white/45 blur-md"
        initial={{ x: '-160%', opacity: 0 }}
        animate={
          hovered || busy
            ? { x: ['-160%', '420%'], opacity: [0, 0.9, 0] }
            : { x: '-160%', opacity: 0 }
        }
        transition={{ duration: 1.5, repeat: hovered || busy ? Infinity : 0, repeatDelay: 0.35 }}
      />

      <span className="relative z-10 flex items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {busy ? (
            <motion.span
              key="busy"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="flex items-center gap-2.5"
            >
              <span className="relative grid h-[18px] w-[18px] place-items-center">
                <span
                  className="absolute inset-0 animate-spin rounded-full"
                  style={{
                    background:
                      'conic-gradient(from 0deg, rgba(28,29,32,0.15), rgba(28,29,32,0.85), rgba(28,29,32,0.15))',
                    mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 0)',
                    WebkitMask:
                      'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 0)',
                  }}
                />
              </span>
              Verifying with Google…
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="flex items-center gap-2.5"
            >
              <GoogleMark />
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  );
}
