'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { registerGlassSurface } from '@/lib/glass/surfaces';

export interface RefractiveGlassCardProps {
  children: ReactNode;
  /** Kept for call-site compatibility; the optics are global now. */
  tier?: 'soft' | 'regular' | 'heavy';
  /** Kept for call-site compatibility; every card refracts. */
  refract?: boolean;
  tight?: boolean;
  radius?: number;
  className?: string;
  style?: CSSProperties;
  as?: 'div' | 'section' | 'article';
}

/**
 * A glass panel.
 *
 * The surface itself is drawn by `<GlassCanvas />` — this element only carries
 * the geometry (its rect and corner radius) plus the hairline rim. There is no
 * `background`, no `backdrop-filter`, no blur: the pixels behind the text are a
 * refracted copy of the real background, produced in WebGL.
 *
 * Anything after the 12th registered panel on a page falls back to a flat tint
 * rather than failing; that cap is a shader uniform-array size, not a bug.
 */
export function RefractiveGlassCard({
  children,
  radius = 28,
  className = '',
  style,
  as: Tag = 'div',
}: RefractiveGlassCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return registerGlassSurface(element, radius);
  }, [radius]);

  return (
    <Tag
      ref={ref}
      className={`relative isolate ${className}`}
      style={{
        borderRadius: radius,
        border: '1px solid rgba(237,241,247,0.13)',
        boxShadow:
          'inset 0 1px 0 rgba(237,241,247,0.18), 0 30px 70px -40px rgba(0,0,0,0.95)',
        ...style,
      }}
    >
      <div className="relative z-[1]">{children}</div>
    </Tag>
  );
}
