import { describe, expect, it } from 'vitest';
import { AA_NON_TEXT, AA_TEXT, contrastRatio, luminance } from '@/lib/contrast';

describe('contrastRatio', () => {
  it('runs from 1 (the same colour) to 21 (black on white), either way round', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it('matches the ratios ADR-100 records for its tokens', () => {
    expect(contrastRatio('#F5F3FA', '#0B0A10')).toBeCloseTo(17.9, 1);
    expect(contrastRatio('#14081F', '#B47AFF')).toBeCloseTo(6.6, 1);
    expect(contrastRatio('#E6CCFF', '#0B0A10')).toBeCloseTo(13.6, 1);
  });

  it('tells a pass from a fail at the AA lines', () => {
    // #767676 on white is the classic just-passing grey; #777777 just fails.
    expect(contrastRatio('#767676', '#ffffff')).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio('#777777', '#ffffff')).toBeLessThan(AA_TEXT);
    expect(contrastRatio('#949494', '#ffffff')).toBeGreaterThanOrEqual(AA_NON_TEXT);
    expect(contrastRatio('#959595', '#ffffff')).toBeLessThan(AA_NON_TEXT);
  });
});

describe('luminance', () => {
  it('accepts either case and refuses anything but opaque #rrggbb', () => {
    expect(luminance('#FFFFFF')).toBe(luminance('#ffffff'));
    expect(() => luminance('#fff')).toThrow(/rrggbb/);
    expect(() => luminance('rgb(0 0 0 / 0.5)')).toThrow(/rrggbb/);
    expect(() => luminance('#12345g')).toThrow(/rrggbb/);
  });
});
