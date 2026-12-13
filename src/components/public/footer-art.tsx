'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import {
  FOOTER_ART,
  FOOTER_ART_SIZES,
  footerArtPath,
  footerArtSrcSet,
} from '@/lib/brand/footer-art';
import { startFooterLights } from './footer-lights';

/**
 * The footer's engraved night concert (ADR-100, docs/BRAND.md). A plain
 * <picture>, lazy, in a box of fixed height (the art's own shape, never under
 * 300px), so nothing below or above moves when it arrives. `screen` melts the
 * art's black into the footer's night.
 *
 * Without JavaScript it is simply the picture. With it, two touches:
 * - the plate etches in from the stage the first time it scrolls into view
 *   (only if it was off screen when the page loaded: content already on
 *   screen is never hidden to be revealed);
 * - a canvas lights the beams, the stage and the phones (footer-lights.ts).
 * Under prefers-reduced-motion neither runs: the picture is the still.
 *
 * `children` is the © and legal row, laid over the art's foot on a fade to
 * the night so it keeps its contrast (see the fade below).
 */
export function FooterArt({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const lights = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = scene.current;
    const canvas = lights.current;
    if (!el || !canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stop: (() => void) | null = null;

    const start = () => {
      let etch: IntersectionObserver | null = null;
      if (el.getBoundingClientRect().top > window.innerHeight) {
        el.dataset.etch = 'armed';
        etch = new IntersectionObserver(
          (entries) => {
            if (!entries.at(-1)?.isIntersecting) return;
            el.dataset.etch = 'run';
            etch?.disconnect();
          },
          { threshold: 0.2 },
        );
        etch.observe(el);
      }
      const stopLights = startFooterLights(canvas);
      return () => {
        etch?.disconnect();
        stopLights();
        delete el.dataset.etch;
      };
    };
    // Reduced motion can be turned on while the page is open: stop at once
    // (the picture is the still), and start again if it is turned off.
    const sync = () => {
      if (reduced.matches) {
        stop?.();
        stop = null;
      } else if (!stop) {
        stop = start();
      }
    };
    sync();
    reduced.addEventListener('change', sync);
    return () => {
      reduced.removeEventListener('change', sync);
      stop?.();
    };
  }, []);

  return (
    <div
      ref={scene}
      data-testid="footer-art"
      className="footer-scene relative h-[max(300px,47.84cqi)] overflow-hidden"
    >
      <div className="footer-plate absolute inset-0" aria-hidden="true">
        <picture>
          <source type="image/avif" srcSet={footerArtSrcSet('avif')} sizes={FOOTER_ART_SIZES} />
          <img
            src={footerArtPath(1280, 'webp')}
            srcSet={footerArtSrcSet('webp')}
            sizes={FOOTER_ART_SIZES}
            width={FOOTER_ART.width}
            height={FOOTER_ART.height}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover object-bottom mix-blend-screen"
          />
        </picture>
        <canvas ref={lights} className="absolute inset-0 size-full mix-blend-screen" />
      </div>
      {/* The fade runs in the 3rem above the text, so every line of it sits on
          at least 75% night: AA for the soft text over the art's brightest
          pixels (about 8:1). Starting the fade at the text left its first
          lines near 3:1 on a phone. */}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-b from-night/0 to-night/75 to-[length:3rem] pt-12">
        {children}
      </div>
    </div>
  );
}
