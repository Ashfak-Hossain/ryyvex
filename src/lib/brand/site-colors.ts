import type { Viewport } from 'next';

/**
 * ADR-100: the public site's ground and night (globals.css, `--background`
 * and `--night` under data-theme="dark"), for the manifest's splash and the
 * browser bar. Hex here because the manifest and `<meta name="theme-color">`
 * cannot read CSS variables; theme-tokens.test.ts keeps them equal.
 */
export const SITE_GROUND = '#0b0a10';
export const SITE_NIGHT = '#07060b';

/**
 * A phone's browser bar takes the night, so it runs on from the header
 * instead of a light strip. Only the public roots use it: the door sets its
 * own, and the admin stays light.
 */
export const publicViewport: Viewport = { themeColor: SITE_NIGHT };
