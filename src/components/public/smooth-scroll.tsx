'use client';

import Lenis from 'lenis';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { shouldSmoothScroll } from '@/lib/motion';

/**
 * Lenis on the public site (ADR-100): smooth scrolling for the mouse wheel
 * only. Never on touch, never under prefers-reduced-motion, and it stops if
 * the reader turns reduced motion on while the page is open. Renders nothing.
 * A scrollable area that must keep its own wheel carries `data-lenis-prevent`.
 *
 * While a wheel scroll is still easing (about a second), Lenis ignores native
 * scrolls and keeps driving towards its own target. So anything else that
 * scrolls the page must reset it first, or Lenis drags the page back: Next's
 * scroll-to-top on a new page, an `#anchor` jump, back and forward. A link
 * click resets it before the browser or Next move the page, and a new path
 * resets it again (back and forward, and `router.push` from code).
 */
export function SmoothScroll() {
  const lenis = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(pointer: fine)');

    const sync = () => {
      const want = shouldSmoothScroll({
        reducedMotion: reduced.matches,
        finePointer: fine.matches,
      });
      if (want && !lenis.current) lenis.current = new Lenis({ autoRaf: true });
      if (!want && lenis.current) {
        lenis.current.destroy();
        lenis.current = null;
      }
    };
    // Capture phase: runs before Next's Link handler and the browser's own jump.
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a[href]'))
        lenis.current?.reset();
    };

    sync();
    reduced.addEventListener('change', sync);
    fine.addEventListener('change', sync);
    document.addEventListener('click', onClick, true);
    return () => {
      reduced.removeEventListener('change', sync);
      fine.removeEventListener('change', sync);
      document.removeEventListener('click', onClick, true);
      lenis.current?.destroy();
      lenis.current = null;
    };
  }, []);

  useEffect(() => {
    lenis.current?.reset();
  }, [pathname]);

  return null;
}
