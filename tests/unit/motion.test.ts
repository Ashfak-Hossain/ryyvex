import { describe, expect, it } from 'vitest';
import { MAX_TILT_DEG, shouldSmoothScroll, shouldTiltPoster, tiltAngles } from '@/lib/motion';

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

describe('shouldTiltPoster (ADR-100: the poster follows a mouse, never a finger)', () => {
  it('tilts for a fine pointer when no less motion is asked', () => {
    expect(shouldTiltPoster({ finePointer: true, reducedMotion: false })).toBe(true);
  });

  it('stays flat under prefers-reduced-motion and on touch', () => {
    expect(shouldTiltPoster({ finePointer: true, reducedMotion: true })).toBe(false);
    expect(shouldTiltPoster({ finePointer: false, reducedMotion: false })).toBe(false);
  });
});

describe('tiltAngles', () => {
  const box = { width: 400, height: 200 };

  it('is flat with the pointer at the centre', () => {
    expect(tiltAngles({ x: 200, y: 100 }, box)).toEqual({ rotateX: 0, rotateY: 0 });
  });

  it('leans the full amount at the corners, the side under the pointer pressed away', () => {
    expect(tiltAngles({ x: 400, y: 0 }, box)).toEqual({
      rotateX: MAX_TILT_DEG,
      rotateY: MAX_TILT_DEG,
    });
    expect(tiltAngles({ x: 0, y: 200 }, box)).toEqual({
      rotateX: -MAX_TILT_DEG,
      rotateY: -MAX_TILT_DEG,
    });
  });

  it('clamps a pointer outside the box instead of overshooting', () => {
    expect(tiltAngles({ x: 1200, y: -500 }, box)).toEqual({
      rotateX: MAX_TILT_DEG,
      rotateY: MAX_TILT_DEG,
    });
  });

  it('stays flat for a box with no size (not laid out yet)', () => {
    expect(tiltAngles({ x: 10, y: 10 }, { width: 0, height: 0 })).toEqual({
      rotateX: 0,
      rotateY: 0,
    });
  });
});
