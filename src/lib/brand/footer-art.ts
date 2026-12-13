/**
 * The footer's engraved concert (ADR-100, docs/BRAND.md). One place for its
 * size, the widths it is served at and the light-map coordinates, shared by
 * the build script (scripts/brand/footer-art.ts), the <picture> and the
 * canvas that lights it.
 */
export const FOOTER_ART = {
  /** The source's pixels; every coordinate below is a fraction of them. */
  width: 2986,
  height: 1280,
  /** The beams-only copy the canvas lights, served at one width. */
  beams: '/brand/footer-beams.webp',
  beamsWidth: 1493,
} as const;

/**
 * Where each fan of beams starts: the top of a truss tower either side of
 * the stage, as fractions of the art. The beams run up and outwards from
 * here, and the two fans cross above the stage. The build script cuts the
 * beams-only copy from these points, and the canvas runs its light up the
 * beams from them, so the two always agree.
 */
export const FOOTER_BEAM_ORIGINS: readonly (readonly [number, number])[] = [
  [0.4337, 0.578],
  [0.5643, 0.578],
];

/** Widths of the served picture. 1920 covers a 1440px screen at 1.33x and a phone at 2.7x (700 CSS px). */
export const FOOTER_ART_WIDTHS = [768, 1280, 1920] as const;

export function footerArtPath(width: number, format: 'avif' | 'webp'): string {
  return `/brand/footer-art-${width}.${format}`;
}

export function footerArtSrcSet(format: 'avif' | 'webp'): string {
  return FOOTER_ART_WIDTHS.map((w) => `${footerArtPath(w, format)} ${w}w`).join(', ');
}

/**
 * The picture covers its box anchored to the bottom (object-fit: cover,
 * object-position: bottom). On a phone (300px tall) it is drawn 700 CSS px
 * wide (300 x 2986 / 1280) and cropped at the sides, so it never asks for
 * less than that.
 */
export const FOOTER_ART_SIZES = '(max-width: 700px) 700px, 100vw';

/**
 * Where the picture's pixels land in a box of w x h under that fit: the
 * scale, and the offset of its top-left corner. The canvas uses it to put
 * its light on the drawing's own lines.
 */
export function coverBottom(w: number, h: number): { scale: number; dx: number; dy: number } {
  const scale = Math.max(w / FOOTER_ART.width, h / FOOTER_ART.height);
  return {
    scale,
    dx: (w - FOOTER_ART.width * scale) / 2,
    dy: h - FOOTER_ART.height * scale,
  };
}
