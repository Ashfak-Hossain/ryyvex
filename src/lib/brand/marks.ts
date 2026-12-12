/**
 * The brand (docs/BRAND.md, ADR-097): the client's logo, a 1254 px square PNG,
 * used as it is: no redraw and no vector. Every place the logo shows uses
 * one of two cuts from it, and `pnpm brand:assets` writes every served file
 * from the source. Plain data: no React, no fonts, safe on server and client.
 * All rights reserved, like the code: LICENSE (ADR-091).
 */

/** Charcoal ink, warm paper and the marigold accent (globals.css tokens). */
export const BRAND_COLORS = { ink: '#1C1A17', paper: '#FBFAF8', marigold: '#EDA43C' } as const;

/**
 * The client's file, pixel for pixel. Its embedded content-credentials
 * record (a caBX chunk naming the tool that made it) was removed before
 * commit, at the owner's choice. The script refuses any other size.
 */
export const LOGO_SOURCE = {
  path: 'src/lib/brand/source/client-logo-2026-12-12.png',
  size: 1254,
} as const;

/**
 * The badge: the whole square, ring and all. For square places: icons,
 * the share card's stub, the stand-in for a missing cover.
 */
export const BADGE = { path: 'src/lib/brand/images/badge.png', size: 512 } as const;

/**
 * The banner: the word and its swoosh, cut from the badge for every
 * horizontal place. In the badge the word is about an eighth of the height,
 * 3 px at the header's size; in the banner it is about a third.
 *
 * The rectangle alone would catch arcs of the ring in its corners, so
 * everything farther than `maskRadius` from the centre is painted black
 * first. The logo's own glow ends 540 px out and the ring's starts at 565,
 * so the mask fades out across the dark gap between them and touches
 * neither (measured on the source, 2026-12-13).
 */
export const BANNER_CROP = {
  left: 70,
  top: 385,
  width: 1120,
  height: 450,
  maskFadeFrom: 548,
  maskRadius: 562,
} as const;

/** The banner's width for a height, both in CSS px. */
export function bannerWidth(height: number): number {
  return Math.round((height * BANNER_CROP.width) / BANNER_CROP.height);
}

/** The banner file the site serves (next/image resizes it per screen). */
export const BANNER = { path: 'src/lib/brand/images/banner.png', height: 300 } as const;

/**
 * The emailed logo: a hosted PNG, since mail clients drop SVG. Shown 40 px
 * high so the word stays readable; the file is drawn at 3x for sharp
 * screens. Gmail caches images by URL, so a changed logo gets a new name.
 */
export const EMAIL_LOGO = {
  path: '/brand/email-logo-ryyvex-neon.png',
  width: bannerWidth(40),
  height: 40,
  scale: 3,
} as const;

/**
 * The app icons. The badge's ring runs to the edge, and launchers may crop
 * a maskable icon to a circle of 40% of its side, so the maskable copy has
 * the badge shrunk to `fill` of the square on black: its ring then ends
 * inside that circle.
 */
export const APP_ICONS = {
  any: { path: 'src/app/icon.png', url: '/icon.png', size: 512 },
  apple: { path: 'src/app/apple-icon.png', url: '/apple-icon.png', size: 180 },
  maskable: { path: 'public/brand/icon-maskable.png', url: '/brand/icon-maskable.png', size: 512 },
  maskableFill: 0.78,
} as const;

/** The favicon's frames: the badge, downsized. At 16 px the word is gone. */
export const FAVICON = { path: 'src/app/favicon.ico', sizes: [16, 32, 48] } as const;

/**
 * Embedded copies for what renders without a file system or a URL: the
 * ticket PDF (its banner, drawn at 4x of 26 pt) and the share card (its
 * badge, at the 200 px it is shown). Written as data URIs into
 * images.generated.ts, so neither the web image nor the worker has to ship
 * a PNG beside the code.
 */
export const EMBEDDED = {
  path: 'src/lib/brand/images.generated.ts',
  pdfBannerHeight: 104,
  ogBadgeSize: 200,
} as const;

/** The README's logo, the banner at 2x of the 64 px it is shown. */
export const README_LOGO = { path: '.github/assets/logo.png', height: 128 } as const;

/** The docs site's copies: the nav banner (3x of the 32 px it is shown) and its icon. */
export const DOCS_SITE = {
  banner: { path: 'docs-site/public/brand/banner.png', url: '/brand/banner.png', height: 96 },
  icon: { path: 'docs-site/app/icon.png', size: 512 },
  module: 'docs-site/lib/brand.generated.ts',
} as const;
