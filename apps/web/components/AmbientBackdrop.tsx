'use client';

import { GlassCanvas } from './glass/GlassCanvas';

/**
 * The environment.
 *
 * One fixed WebGL canvas paints the background (ink gradient, diagonal folds,
 * two light pools, vignette, grain) and refracts it inside every registered
 * glass panel. No CSS gradient stack, no blur, no orbs made of divs.
 *
 * It sits at `-z-10`, behind all content, so DOM text stays native.
 */
export function AmbientBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={{
        background:
          'radial-gradient(120% 90% at 15% 0%, #14243f 0%, #0a1120 45%, #070a12 75%, #05070d 100%)',
      }}
    >
      <GlassCanvas />
    </div>
  );
}
