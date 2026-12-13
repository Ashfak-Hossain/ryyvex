import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FOOTER_ART,
  FOOTER_ART_SIZES,
  FOOTER_ART_WIDTHS,
  FOOTER_BEAM_ORIGINS,
  coverBottom,
  footerArtPath,
  footerArtSrcSet,
} from '@/lib/brand/footer-art';

describe('the footer art files (ADR-100)', () => {
  it('are all committed: every width the srcset names, in both formats, and the beams', () => {
    for (const w of FOOTER_ART_WIDTHS) {
      for (const f of ['avif', 'webp'] as const) expect(existsSync(`public${footerArtPath(w, f)}`)).toBe(true);
    }
    expect(existsSync(`public${FOOTER_ART.beams}`)).toBe(true);
  });

  it('lists each width once with its descriptor', () => {
    expect(footerArtSrcSet('avif')).toBe(
      '/brand/footer-art-768.avif 768w, /brand/footer-art-1280.avif 1280w, /brand/footer-art-1920.avif 1920w',
    );
  });
});

describe('coverBottom: where the art lands, so the light sits on its lines', () => {
  it('fills a box of the art\'s own shape exactly', () => {
    const box = coverBottom(FOOTER_ART.width / 2, FOOTER_ART.height / 2);
    expect(box.scale).toBeCloseTo(0.5, 5);
    expect(box.dx).toBeCloseTo(0, 5);
    expect(box.dy).toBeCloseTo(0, 5);
  });

  it('on a phone (300px tall) scales to the height and crops the sides evenly', () => {
    const box = coverBottom(390, 300);
    const drawn = FOOTER_ART.width * box.scale;
    expect(FOOTER_ART.height * box.scale).toBeCloseTo(300, 5);
    expect(drawn).toBeGreaterThan(390);
    expect(box.dx).toBeCloseTo((390 - drawn) / 2, 5);
    expect(box.dy).toBeCloseTo(0, 5);
  });

  it('anchors to the bottom when the box is wider than the art: the crowd stays, the sky is cut', () => {
    const box = coverBottom(2000, 600);
    expect(box.dx).toBeCloseTo(0, 5);
    expect(box.dy).toBeLessThan(0);
    expect(box.dy + FOOTER_ART.height * box.scale).toBeCloseTo(600, 5);
  });
});

describe('the footer box matches the art (ADR-100: no shift when it arrives)', () => {
  it('is as tall as the art at its width: the cqi in the class is height / width', () => {
    const tsx = readFileSync('src/components/public/footer-art.tsx', 'utf8');
    const cqi = /h-\[max\(300px,([\d.]+)cqi\)\]/.exec(tsx)?.[1];
    expect(Number(cqi)).toBeCloseTo((FOOTER_ART.height / FOOTER_ART.width) * 100, 2);
  });

  it('asks a phone for the width the art is drawn at when 300px tall', () => {
    const phone = Math.round((300 * FOOTER_ART.width) / FOOTER_ART.height);
    expect(FOOTER_ART_SIZES).toBe(`(max-width: ${phone}px) ${phone}px, 100vw`);
  });

  it('keeps the beam origins inside the art and the phone crop', () => {
    // A phone shows the middle 390 of 700 px: both fans must stay in it.
    const shown = 390 / ((300 * FOOTER_ART.width) / FOOTER_ART.height);
    for (const [u, v] of FOOTER_BEAM_ORIGINS) {
      expect(Math.abs(u - 0.5)).toBeLessThan(shown / 2);
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('keeps the beam origins sorted left to right and level', () => {
    // footer-lights.ts splits the canvas at the midpoints between origins:
    // that needs them in order, and level so the two rings meet at the seam.
    const us = FOOTER_BEAM_ORIGINS.map(([u]) => u);
    expect(us).toEqual([...us].sort((a, b) => a - b));
    const v0 = FOOTER_BEAM_ORIGINS[0]?.[1];
    for (const [, v] of FOOTER_BEAM_ORIGINS) expect(v).toBe(v0);
  });
});
