'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

/**
 * Pointer-driven 3D tilt. The perspective lives on the wrapper, the rotation on
 * the child, and both axes are spring-damped so the card settles instead of
 * snapping back.
 */
export function TiltCard({
  children,
  className = '',
  max = 9,
  perspective = 1000,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  perspective?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [max, -max]), {
    stiffness: 170,
    damping: 18,
    mass: 0.5,
  });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-max, max]), {
    stiffness: 170,
    damping: 18,
    mass: 0.5,
  });

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
  };

  const reset = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <div ref={ref} style={{ perspective }} className={className}>
      <motion.div
        onPointerMove={onPointerMove}
        onPointerLeave={reset}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
}
