import { describe, expect, it } from 'vitest';
import {
  RING_COUNT,
  type Rgb,
  VIOLET,
  fromHsl,
  heroScrollProgress,
  isRingGap,
  parseRgb,
  rampAt,
  ringAlpha,
  ringStops,
  ringsShape,
  shouldAnimateRings,
  toHsl,
} from '@/lib/brand/hero-rings';
import { seededRandom } from '@/lib/brand/seeded-random';

// The home hero's rings (ADR-100, V1c). The swatches are ADR-100's; the
// event colour slice adds the last ones, which must pass these too.
const SWATCHES: Record<string, Rgb> = {
  violet: [180, 122, 255],
  crimson: [255, 77, 109],
  teal: [45, 212, 191],
  amber: [255, 176, 32],
};

describe('parseRgb', () => {
  it('reads --ev-rgb as CSS gives it, with spaces, commas or an alpha', () => {
    expect(parseRgb('180 122 255')).toEqual([180, 122, 255]);
    expect(parseRgb(' 255, 77, 109 ')).toEqual([255, 77, 109]);
    expect(parseRgb('45 212 191 / 0.5')).toEqual([45, 212, 191]);
  });

  it('falls back to violet for anything it cannot read, so the hero is never blank', () => {
    for (const bad of [
      '',
      '   ',
      'red',
      '180 122',
      '300 0 0',
      '-1 0 0',
      'NaN 1 2',
      null,
      undefined,
    ]) {
      expect(parseRgb(bad)).toEqual(VIOLET);
    }
  });
});

describe('the ramp from one event colour', () => {
  it('HSL round-trips every swatch to within one step', () => {
    for (const rgb of Object.values(SWATCHES)) {
      const back = fromHsl(...toHsl(rgb));
      back.forEach((v, i) => expect(Math.abs(v - (rgb[i] ?? 0))).toBeLessThanOrEqual(1));
    }
  });

  it('a grey has no hue and stays grey', () => {
    expect(toHsl([128, 128, 128])[1]).toBe(0);
    expect(fromHsl(0, 0, 0.5)).toEqual([128, 128, 128]);
  });

  it.each(Object.entries(SWATCHES))(
    '%s: the colour itself at 0.26, near-white at the core, darker to the rim, one hue',
    (_, rgb) => {
      const stops = ringStops(rgb);
      expect(stops.map(([at]) => at)).toEqual([0, 0.1, 0.26, 0.5, 0.75, 1]);
      expect(stops[2]?.[1]).toEqual(rgb);
      const lightness = stops.map(([, c]) => toHsl(c)[2]);
      expect(lightness[0]).toBeGreaterThan(0.95);
      for (let i = 1; i < lightness.length; i++) {
        expect(lightness[i]).toBeLessThan(lightness[i - 1] ?? 1);
      }
      const hue = toHsl(rgb)[0];
      for (const [, c] of stops) {
        const h = toHsl(c);
        // Near-white and near-black lose hue precision; the mid stops keep it.
        if (h[2] > 0.1 && h[2] < 0.9) expect(Math.abs(h[0] - hue)).toBeLessThan(3);
      }
    },
  );

  it('rampAt holds the ends and blends in between', () => {
    const stops = ringStops(VIOLET);
    expect(rampAt(stops, -1)).toEqual(stops[0]?.[1]);
    expect(rampAt(stops, 0)).toEqual(stops[0]?.[1]);
    expect(rampAt(stops, 2)).toEqual(stops.at(-1)?.[1]);
    expect(rampAt(stops, 0.26)).toEqual(VIOLET);
    // Halfway between two stops is halfway between their colours.
    const a = stops[2]?.[1] ?? VIOLET;
    const b = stops[3]?.[1] ?? VIOLET;
    const mid = rampAt(stops, 0.38);
    mid.forEach((v, i) =>
      expect(v).toBe(Math.round((a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * 0.5)),
    );
  });

  it('rampAt with no stops falls back to violet', () => {
    expect(rampAt([], 0.5)).toEqual(VIOLET);
  });
});

describe('the rings', () => {
  it('every ring is visible but never more than full alpha', () => {
    for (let i = 0; i < RING_COUNT; i++) {
      const a = ringAlpha(i / (RING_COUNT - 1));
      expect(a).toBeGreaterThan(0);
      expect(a).toBeLessThanOrEqual(1);
    }
    expect(ringAlpha(-5)).toBe(ringAlpha(0));
    expect(ringAlpha(5)).toBe(ringAlpha(1));
  });

  it('fade from the core out, with the logo dark gap near the core', () => {
    expect(ringAlpha(0)).toBeGreaterThan(ringAlpha(0.5));
    expect(ringAlpha(0.5)).toBeGreaterThan(ringAlpha(1));
    expect(isRingGap(0.17)).toBe(true);
    expect(isRingGap(0.1)).toBe(false);
    expect(ringAlpha(0.17)).toBeLessThan(ringAlpha(0.25));
  });

  it('flatten and spread as the hero scrolls away, and no further', () => {
    expect(ringsShape(0)).toEqual({ tilt: 0.22, spread: 1 });
    expect(ringsShape(1).tilt).toBeCloseTo(0.12);
    expect(ringsShape(1).spread).toBeCloseTo(1.25);
    expect(ringsShape(-1)).toEqual(ringsShape(0));
    expect(ringsShape(3)).toEqual(ringsShape(1));
  });

  it('scroll progress is 0 in place, 1 once moved up by its own height, clamped', () => {
    expect(heroScrollProgress(0, 600)).toBe(0);
    expect(heroScrollProgress(40, 600)).toBe(0);
    expect(heroScrollProgress(-300, 600)).toBe(0.5);
    expect(heroScrollProgress(-900, 600)).toBe(1);
    expect(heroScrollProgress(-100, 0)).toBe(0);
  });

  it('animate only on screen, in a visible tab, and without reduced motion', () => {
    const on = { onScreen: true, tabHidden: false, reducedMotion: false };
    expect(shouldAnimateRings(on)).toBe(true);
    expect(shouldAnimateRings({ ...on, onScreen: false })).toBe(false);
    expect(shouldAnimateRings({ ...on, tabHidden: true })).toBe(false);
    expect(shouldAnimateRings({ ...on, reducedMotion: true })).toBe(false);
  });
});

describe('seededRandom', () => {
  it('repeats for a seed, differs between seeds, stays in [0, 1)', () => {
    const a = seededRandom(11);
    const b = seededRandom(11);
    const c = seededRandom(41);
    const xs = Array.from({ length: 50 }, () => a());
    expect(Array.from({ length: 50 }, () => b())).toEqual(xs);
    expect(Array.from({ length: 50 }, () => c())).not.toEqual(xs);
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
