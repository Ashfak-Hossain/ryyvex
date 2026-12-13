// Writes the footer's engraved concert (docs/BRAND.md "The footer art",
// ADR-100) at the widths the footer's <picture> lists:
//   pnpm brand:footer-art <art.jpeg>
// The source is the owner's chosen Ideogram engraving (2986 x 1280). It is
// kept outside the repository; only what is served lives here.
//   public/brand/footer-art-<w>.avif|webp  the picture, w in FOOTER_ART_WIDTHS
//   public/brand/footer-beams.webp         the beams alone, one size: the canvas scales it
//
// Two steps happen on the way:
// - Black point. The engraving sits on textured paper whose "black" is about
//   24/255. Under `mix-blend-mode: screen` that would lift the footer's whole
//   night, so the paper's grain (the sky's 95th percentile) is mapped to 0
//   and the rest stretched back to full range.
// - The beams-only copy, which the footer's canvas lights. It is cut from the
//   art: bright pixels above the two beam origins and inside each fan's cone,
//   minus specks too small to be a beam (the stars).
import { mkdir, writeFile } from 'node:fs/promises';
import sharp, { type Sharp } from 'sharp';
import {
  FOOTER_ART,
  FOOTER_ART_WIDTHS,
  FOOTER_BEAM_ORIGINS,
  footerArtPath,
} from '../../src/lib/brand/footer-art';

/** The lowest a beam rises from its origin; the stage roof and rooftops sit below this. */
const MIN_ELEVATION_DEG = 30;
/** Brightness (0-255, after the black point) a pixel needs to count as a beam's line. */
const BEAM_LUMA = 45;
/** Bright specks smaller than this many pixels are stars, not beams. */
const MIN_BEAM_AREA = 60;

type Raw = { data: Buffer; width: number; height: number; channels: number };

async function raw(input: Sharp): Promise<Raw> {
  const { data, info } = await input.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: info.channels };
}

function luma(img: Raw, p: number): number {
  const i = p * img.channels;
  return (
    0.2126 * (img.data[i] ?? 0) + 0.7152 * (img.data[i + 1] ?? 0) + 0.0722 * (img.data[i + 2] ?? 0)
  );
}

/** The sky's 95th-percentile brightness: the paper's grain, which becomes black. */
function blackPoint(img: Raw): number {
  const hist = new Array<number>(256).fill(0);
  const rows = Math.floor(img.height / 4);
  for (let p = 0; p < rows * img.width; p++) {
    const v = Math.round(luma(img, p));
    hist[v] = (hist[v] ?? 0) + 1;
  }
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v] ?? 0;
    if (seen >= rows * img.width * 0.95) return v;
  }
  return 0;
}

/** Keeps the beams' lines and blacks out everything else. */
function cutBeams(img: Raw): Buffer {
  const { width: W, height: H } = img;
  const origins = FOOTER_BEAM_ORIGINS.map(([u, v]) => [u * W, v * H] as const);
  const minRise = Math.sin((MIN_ELEVATION_DEG * Math.PI) / 180);
  const on = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (luma(img, p) < BEAM_LUMA) continue;
      // Inside a fan: above its origin and rising steeply enough from it.
      const inFan = origins.some(([ox, oy]) => {
        const dx = x - ox;
        const dy = oy - y;
        return dy > 0 && dy / Math.hypot(dx, dy) >= minRise;
      });
      if (inFan) on[p] = 1;
    }
  }
  // Drop the stars: connected specks too small to be part of a beam.
  const keep = new Uint8Array(W * H);
  const seen = new Uint8Array(W * H);
  for (let start = 0; start < W * H; start++) {
    if (!on[start] || seen[start]) continue;
    const blob = [start];
    seen[start] = 1;
    for (let k = 0; k < blob.length; k++) {
      const q = blob[k] ?? 0;
      const x = q % W;
      for (const r of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) {
        if (r >= 0 && r < W * H && on[r] && !seen[r]) {
          seen[r] = 1;
          blob.push(r);
        }
      }
    }
    if (blob.length >= MIN_BEAM_AREA) for (const q of blob) keep[q] = 1;
  }
  const out = Buffer.alloc(W * H * 3);
  for (let p = 0; p < W * H; p++) {
    if (!keep[p]) continue;
    for (let c = 0; c < 3; c++) out[p * 3 + c] = img.data[p * img.channels + c] ?? 0;
  }
  return out;
}

async function main(): Promise<void> {
  const [source] = process.argv.slice(2);
  if (!source) {
    console.error('Usage: pnpm brand:footer-art <art.jpeg>');
    process.exitCode = 1;
    return;
  }
  const meta = await sharp(source).metadata();
  if (meta.width !== FOOTER_ART.width || meta.height !== FOOTER_ART.height) {
    throw new Error(
      `expected ${FOOTER_ART.width}x${FOOTER_ART.height}, got ${meta.width}x${meta.height}`,
    );
  }

  const bp = blackPoint(await raw(sharp(source)));
  const gain = 255 / (255 - bp);
  const art = await raw(
    sharp(source)
      .removeAlpha()
      .linear(gain, -bp * gain),
  );
  // cutBeams reads three channels per pixel: a grey or two-channel source
  // would make it read its neighbours' bytes.
  if (art.channels !== 3) throw new Error(`expected an RGB source, got ${art.channels} channels`);
  const level = { raw: { width: art.width, height: art.height, channels: 3 as const } };
  console.log(`black point ${bp}/255`);

  await mkdir('public/brand', { recursive: true });
  const out: [string, Buffer][] = [];
  for (const w of FOOTER_ART_WIDTHS) {
    const resized = sharp(art.data, level).resize({ width: w });
    out.push([
      `public${footerArtPath(w, 'avif')}`,
      await resized.clone().avif({ quality: 50, effort: 6 }).toBuffer(),
    ]);
    out.push([
      `public${footerArtPath(w, 'webp')}`,
      await resized.clone().webp({ quality: 72, effort: 6 }).toBuffer(),
    ]);
  }
  out.push([
    `public${FOOTER_ART.beams}`,
    await sharp(cutBeams(art), { raw: { width: art.width, height: art.height, channels: 3 } })
      .resize({ width: FOOTER_ART.beamsWidth })
      .webp({ quality: 80 })
      .toBuffer(),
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
