/**
 * Motion rules shared by the public site's scripts (ADR-100). Each script
 * listens to the reduced-motion media query itself, so it can stop the
 * moment the reader asks; the CSS side is the reduced-motion
 * block in globals.css.
 */

/**
 * Lenis smooths the mouse wheel only (ADR-100): a fine pointer, and no
 * request for less motion. Touch keeps the phone's own momentum.
 */
export function shouldSmoothScroll(env: { reducedMotion: boolean; finePointer: boolean }): boolean {
  return env.finePointer && !env.reducedMotion;
}

/**
 * The event poster tilts with the pointer (ADR-100), under the same rule as
 * Lenis: a mouse or trackpad, and no request for less motion. A finger has
 * no hover to follow, so on touch the poster stays flat.
 */
export function shouldTiltPoster(env: { reducedMotion: boolean; finePointer: boolean }): boolean {
  return env.finePointer && !env.reducedMotion;
}

/** The most the poster leans, in degrees: enough to feel, too little to read as a gimmick. */
export const MAX_TILT_DEG = 6;

/**
 * Pointer position over the poster → its lean. `x` and `y` are the pointer's
 * offset inside the box, `width` and `height` the box. The side under the
 * pointer presses away from the reader, as if pushed: right of centre turns
 * the right edge back (`rotateY` > 0), above centre tips the top edge back
 * (`rotateX` > 0). A pointer
 * outside the box (a fast exit) is clamped, never overshoots.
 */
export function tiltAngles(
  pointer: { x: number; y: number },
  box: { width: number; height: number },
  max = MAX_TILT_DEG,
): { rotateX: number; rotateY: number } {
  if (box.width <= 0 || box.height <= 0) return { rotateX: 0, rotateY: 0 };
  const clamp = (n: number) => Math.min(1, Math.max(-1, n));
  // -1 at the left/top edge, 0 at the centre, 1 at the right/bottom edge.
  const nx = clamp((pointer.x / box.width) * 2 - 1);
  const ny = clamp((pointer.y / box.height) * 2 - 1);
  // `|| 0` folds -0 into 0, so a centred pointer reads as plainly flat.
  return { rotateX: -ny * max || 0, rotateY: nx * max || 0 };
}
