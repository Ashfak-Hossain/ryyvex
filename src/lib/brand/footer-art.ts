/**
 * The footer's engraved concert (ADR-100, docs/BRAND.md). One place for its
 * size, the widths it is served at and the light-map coordinates, shared by
 * the build script (scripts/brand/footer-art.ts), the <picture> and the
 * canvas that lights it.
 */
export const FOOTER_ART = {
  /** The source's pixels; every coordinate below is a fraction of them. */
  width: 2496,
  height: 1194,
  /** The beams-only copy the canvas lights, served at one width. */
  beams: '/brand/footer-beams.webp',
  beamsWidth: 1248,
} as const;

/** Widths of the served picture. 1920 covers a 1440px screen at 1.33x and a phone at 3x (627 CSS px). */
export const FOOTER_ART_WIDTHS = [768, 1280, 1920] as const;

export function footerArtPath(width: number, format: 'avif' | 'webp'): string {
  return `/brand/footer-art-${width}.${format}`;
}

export function footerArtSrcSet(format: 'avif' | 'webp'): string {
  return FOOTER_ART_WIDTHS.map((w) => `${footerArtPath(w, format)} ${w}w`).join(', ');
}

/**
 * The picture covers its box anchored to the bottom (object-fit: cover,
 * object-position: bottom). On a phone (300px tall) it is drawn 627 CSS px
 * wide and cropped at the sides, so it never asks for less than that.
 */
export const FOOTER_ART_SIZES = '(max-width: 627px) 627px, 100vw';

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
