import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FOOTER_ART,
  FOOTER_ART_WIDTHS,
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
    const box = coverBottom(1248, 597);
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
