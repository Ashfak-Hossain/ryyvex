/**
 * The maths behind the home hero's light rings (ADR-100, docs/BRAND.md):
 * pure functions, so the colours and the scroll response are tested without
 * a canvas. The drawing itself is src/components/public/hero-rings-draw.ts.
 *
 * The rings echo the logo's glowing ring. One colour per event (`--ev-rgb`)
 * becomes a ramp that keeps its hue and runs from near-white at the core,
 * through the colour itself, to a deep shade at the rim, as the logo does in
 * violet.
 */

export type Rgb = readonly [number, number, number];

/** Brand violet, #B47AFF: the default swatch, and the fallback for a bad value. */
export const VIOLET: Rgb = [180, 122, 255];

/** How many rings, from the core (t = 0) to the rim (t = 1). */
export const RING_COUNT = 72;

/**
 * `--ev-rgb` as CSS gives it ("180 122 255", maybe with commas or an alpha
 * after a slash) → three channels. Anything else falls back to violet, so a
 * typo in a swatch never blanks the hero.
 */
export function parseRgb(value: string | null | undefined): Rgb {
  const parts = String(value ?? '')
    .trim()
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  const [r, g, b] = parts;
  if (r === undefined || g === undefined || b === undefined) return VIOLET;
  const ok = [r, g, b].every((v) => Number.isFinite(v) && v >= 0 && v <= 255);
  return ok ? [r, g, b] : VIOLET;
}

export function toHsl([r8, g8, b8]: Rgb): [number, number, number] {
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, Math.min(1, s), l];
}

export function fromHsl(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  const to8 = (v: number) => Math.min(255, Math.max(0, Math.round((v + m) * 255)));
  return [to8(r), to8(g), to8(b)];
}

export type RampStop = readonly [position: number, colour: Rgb];

/**
 * The ramp for one event colour: six stops, the colour itself at 0.26. The
 * lightness steps are the canvas's (V0), chosen so violet gives back the
 * ramp the hero was first drawn with.
 */
export function ringStops(colour: Rgb): RampStop[] {
  const [h, s, l] = toHsl(colour);
  return [
    [0, fromHsl(h, s, 0.985)],
    [0.1, fromHsl(h, s, 0.91)],
    [0.26, colour],
    [0.5, fromHsl(h, s * 0.85, l * 0.6)],
    [0.75, fromHsl(h, s * 0.75, l * 0.36)],
    [1, fromHsl(h, s * 0.7, l * 0.16)],
  ];
}

/** The colour at `t` (0 core … 1 rim) along a ramp; outside [0, 1] it holds the end colour. */
export function rampAt(stops: readonly RampStop[], t: number): Rgb {
  const first = stops[0];
  const last = stops.at(-1);
  if (!first || !last) return VIOLET;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (!a || !b || t > b[0]) continue;
    const k = (t - a[0]) / (b[0] - a[0]);
    const mix = (from: number, to: number) => Math.round(from + (to - from) * k);
    return [mix(a[1][0], b[1][0]), mix(a[1][1], b[1][1]), mix(a[1][2], b[1][2])];
  }
  return last[1];
}

/** The dark band a little way out from the core, as in the logo's ring. */
export function isRingGap(t: number): boolean {
  return t > 0.15 && t < 0.2;
}

/**
 * How bright ring `t` is: brightest at the core, fading to a faint rim, and
 * almost nothing in the gap. Always inside (0, 1].
 */
export function ringAlpha(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  const alpha = Math.pow(1 - clamped, 1.6) * 0.85 + 0.04;
  return isRingGap(clamped) ? alpha * 0.12 : alpha;
}

/**
 * How far the hero has scrolled away: 0 while its top is in place, 1 once
 * it has moved up by its own height. `top` and `height` are the hero's
 * bounding box.
 */
export function heroScrollProgress(top: number, height: number): number {
  if (height <= 0) return 0;
  return Math.min(1, Math.max(0, -top / height));
}

/**
 * The hero flattening on scroll (ADR-100): the rings' ellipse squashes from
 * 0.22 to 0.12 and they spread out by a quarter as the hero leaves. Under
 * reduced motion the caller passes 0, so the frame stays the still one.
 */
export function ringsShape(progress: number): { tilt: number; spread: number } {
  const p = Math.min(1, Math.max(0, progress));
  return { tilt: 0.22 - p * 0.1, spread: 1 + p * 0.25 };
}

/**
 * Whether the rings keep animating: only on screen, in a visible tab, and
 * when the reader has not asked for less motion. Otherwise the canvas holds
 * its last frame (the still, under reduced motion).
 */
export function shouldAnimateRings(env: {
  onScreen: boolean;
  tabHidden: boolean;
  reducedMotion: boolean;
}): boolean {
  return env.onScreen && !env.tabHidden && !env.reducedMotion;
}
