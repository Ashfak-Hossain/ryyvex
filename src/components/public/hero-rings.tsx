'use client';

import { useEffect, useRef } from 'react';
import { startHeroRings } from './hero-rings-draw';

/**
 * The canvas behind the home hero (ADR-100): rings of light in the event's
 * colour (hero-rings-draw.ts). Decorative, so hidden from the tree. Without
 * JavaScript it stays empty and the band's CSS glow is the picture.
 *
 * Reduced motion can be turned on or off while the page is open: the rings
 * restart in the right mode, a single still frame or the loop.
 * `data-rings` says which, for the e2e tests.
 */
export function HeroRings() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stop = () => {};
    const start = () => {
      stop();
      canvas.dataset.rings = reduced.matches ? 'still' : 'running';
      stop = startHeroRings(canvas, { still: reduced.matches });
    };
    start();
    reduced.addEventListener('change', start);
    return () => {
      reduced.removeEventListener('change', start);
      stop();
      delete canvas.dataset.rings;
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-testid="hero-rings"
      className="pointer-events-none absolute inset-0 size-full print:hidden"
    />
  );
}
