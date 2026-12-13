// Writes the footer's engraved concert (docs/BRAND.md "The footer art",
// ADR-100) at the widths the footer's <picture> lists:
//   pnpm brand:footer-art <art.webp> <beams.webp>
// The two sources are the owner's chosen Ideogram engraving (2496 x 1194,
// black point at 0 so `mix-blend-mode: screen` melts it into the night) and
// a copy holding only the beams' bright lines, which the footer's canvas
// lights. Both live on the V0 design canvas as assets; they are not kept in
// the repository, only what is served.
//   public/brand/footer-art-<w>.avif|webp  the picture, w in FOOTER_ART_WIDTHS
//   public/brand/footer-beams.webp         the beams, one size: the canvas scales it
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { FOOTER_ART, FOOTER_ART_WIDTHS, footerArtPath } from '../../src/lib/brand/footer-art';

async function main(): Promise<void> {
  const [art, beams] = process.argv.slice(2);
  if (!art || !beams) {
    console.error('Usage: pnpm brand:footer-art <art.webp> <beams.webp>');
    process.exitCode = 1;
    return;
  }
  const meta = await sharp(art).metadata();
  if (meta.width !== FOOTER_ART.width || meta.height !== FOOTER_ART.height) {
    throw new Error(`expected ${FOOTER_ART.width}x${FOOTER_ART.height}, got ${meta.width}x${meta.height}`);
  }
  await mkdir('public/brand', { recursive: true });
  const out: [string, Buffer][] = [];
  for (const w of FOOTER_ART_WIDTHS) {
    const resized = sharp(art).resize({ width: w });
    out.push([`public${footerArtPath(w, 'avif')}`, await resized.clone().avif({ quality: 50, effort: 6 }).toBuffer()]);
    out.push([`public${footerArtPath(w, 'webp')}`, await resized.clone().webp({ quality: 72, effort: 6 }).toBuffer()]);
  }
  out.push([
    `public${FOOTER_ART.beams}`,
    await sharp(beams).resize({ width: FOOTER_ART.beamsWidth }).webp({ quality: 80 }).toBuffer(),
  ]);
  for (const [path, data] of out) {
    await writeFile(path, data);
    console.log(`${path}: ${data.length} bytes`);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
