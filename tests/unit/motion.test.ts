import { describe, expect, it } from 'vitest';
import { shouldSmoothScroll } from '@/lib/motion';

describe('shouldSmoothScroll (ADR-100: Lenis on the mouse wheel only)', () => {
  it('runs for a fine pointer when no less motion is asked', () => {
    expect(shouldSmoothScroll({ finePointer: true, reducedMotion: false })).toBe(true);
  });

  it('never runs under prefers-reduced-motion', () => {
    expect(shouldSmoothScroll({ finePointer: true, reducedMotion: true })).toBe(false);
  });

  it('never runs on touch: the phone keeps its own momentum', () => {
    expect(shouldSmoothScroll({ finePointer: false, reducedMotion: false })).toBe(false);
    expect(shouldSmoothScroll({ finePointer: false, reducedMotion: true })).toBe(false);
  });
});

