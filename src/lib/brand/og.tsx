import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * ADR-042: the site's generated images: the default share card and the
 * icons. Rendered once at build time (the files are static), with the Noto
 * Sans the ticket PDF already ships, so no font is fetched from the network.
 */
export const BRAND_DARK = '#1c1a17';
export const BRAND_LIGHT = '#fbfaf8';

const FONT_DIR = join(process.cwd(), 'src/server/pdf/fonts');

export async function brandFonts() {
  const [regular, bold, display] = await Promise.all([
    readFile(join(FONT_DIR, 'NotoSans-Regular.ttf')),
    readFile(join(FONT_DIR, 'NotoSans-Bold.ttf')),
    // ADR-092: the share card's headline. WOFF, not WOFF2: next/og reads
    // TTF, OTF and WOFF only.
    readFile(join(FONT_DIR, 'Archivo-ExtraBold.woff')),
  ]);
  return [
    { name: 'Noto Sans', data: regular, weight: 400 as const, style: 'normal' as const },
    { name: 'Noto Sans', data: bold, weight: 700 as const, style: 'normal' as const },
    { name: 'Archivo', data: display, weight: 800 as const, style: 'normal' as const },
  ];
}
