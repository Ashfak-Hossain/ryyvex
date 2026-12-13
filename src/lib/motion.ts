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
