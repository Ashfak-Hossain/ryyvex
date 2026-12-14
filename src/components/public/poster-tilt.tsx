'use client';

import { LazyMotion, domAnimation, m, useSpring } from 'motion/react';
import { type PointerEvent, type ReactNode, useEffect, useState } from 'react';
import { shouldTiltPoster, tiltAngles } from '@/lib/motion';

const SPRING = { stiffness: 160, damping: 18, mass: 0.6 };

/**
 * The event poster leans towards the pointer (ADR-100), through Motion's
 * `LazyMotion` + `domAnimation`, the smallest feature set that animates a
 * transform. Only with a mouse or trackpad and no request for less motion;
 * it settles flat the moment the reader turns reduced motion on. The poster
 * itself is server HTML passed in as children, so without JS, on touch and
 * under reduced motion it is simply there, flat.
 */
export function PosterTilt({ children, className }: { children: ReactNode; className?: string }) {
  const [enabled, setEnabled] = useState(false);
  const rotateX = useSpring(0, SPRING);
  const rotateY = useSpring(0, SPRING);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(pointer: fine)');
    const sync = () => {
      const want = shouldTiltPoster({ reducedMotion: reduced.matches, finePointer: fine.matches });
      setEnabled(want);
      if (!want) {
        // jump(), not set(): under reduced motion it must not spring back.
        rotateX.jump(0);
        rotateY.jump(0);
      }
    };
    sync();
    reduced.addEventListener('change', sync);
    fine.addEventListener('change', sync);
    return () => {
      reduced.removeEventListener('change', sync);
      fine.removeEventListener('change', sync);
    };
  }, [rotateX, rotateY]);

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const angles = tiltAngles(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      { width: rect.width, height: rect.height },
    );
    rotateX.set(angles.rotateX);
    rotateY.set(angles.rotateY);
  };
  const onLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <LazyMotion features={domAnimation} strict>
      <m.div
        className={className}
        data-tilt={enabled ? 'on' : 'off'}
        style={{ rotateX, rotateY, transformPerspective: 900 }}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {children}
      </m.div>
    </LazyMotion>
  );
}
