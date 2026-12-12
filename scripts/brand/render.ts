// Renders every brand file from the client's PNG (docs/BRAND.md, ADR-097),
// in memory. scripts/brand/assets.ts writes what this returns, and
// tests/unit/brand.test.ts compares it with the committed files, so a cut
// that changes without `pnpm brand:assets` fails the tests.
import sharp, { type Sharp } from 'sharp';
import {
  APP_ICONS,
  BADGE,
  BANNER,
  BANNER_CROP,
  bannerWidth,
  DOCS_SITE,
  EMAIL_LOGO,
  EMBEDDED,
  FAVICON,
  LOGO_SOURCE,
  README_LOGO,
} from '../../src/lib/brand/marks';
import {
  assertSourceSize,
  bannerMaskSvg,
  docsBrandModule,
  embeddedImagesModule,
} from '../../src/lib/brand/svg';

/**
 * Indexed colour keeps the glow smooth (checked by eye) at about a quarter
 * of the bytes of full colour. Every resize starts from the full-size cut.
 */
const png = (image: Sharp) =>
  image.png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer();

/** The client's square, refused unless it is the file the cuts were measured on. */
async function loadSource(): Promise<Buffer> {
  const source = await sharp(LOGO_SOURCE.path).toBuffer();
  const { width, height } = await sharp(source).metadata();
  assertSourceSize(width, height);
  return source;
}

/** The banner at the source's own resolution: ring painted out, then cropped. */
async function bannerCut(source: Buffer): Promise<Buffer> {
  const { left, top, width, height, maskFadeFrom, maskRadius } = BANNER_CROP;
  const mask = Buffer.from(bannerMaskSvg(LOGO_SOURCE.size, maskFadeFrom, maskRadius));
  const masked = await sharp(source)
    .composite([{ input: mask, blend: 'multiply' }])
    .png()
    .toBuffer();
  return sharp(masked).extract({ left, top, width, height }).png().toBuffer();
}

const badgeAt = (source: Buffer, size: number) => png(sharp(source).resize(size, size));
const bannerAt = (banner: Buffer, height: number) =>
  png(sharp(banner).resize(bannerWidth(height), height));

// Each ICO frame is an 8-bit RGBA PNG, never a palette one: Next's build
// refuses any other kind inside an .ico ("The PNG is not in RGBA format").
const faviconFrame = (source: Buffer, size: number) =>
  sharp(source).resize(size, size).ensureAlpha().png({ compressionLevel: 9 }).toBuffer();

async function favicon(source: Buffer): Promise<Buffer> {
  const frames = await Promise.all(
    FAVICON.sizes.map(async (size) => ({ size, png: await faviconFrame(source, size) })),
  );
  // ICO: a 6-byte header, one 16-byte entry per image, then the PNG data.
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = 6 + 16 * frames.length;
  const entries = frames.map(({ size, png: frame }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(frame.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += frame.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...frames.map((f) => f.png)]);
}

async function maskableIcon(source: Buffer): Promise<Buffer> {
  const { size } = APP_ICONS.maskable;
  const inner = Math.round(size * APP_ICONS.maskableFill);
  const pad = Math.floor((size - inner) / 2);
  const badge = await sharp(source).resize(inner, inner).png().toBuffer();
  const icon = sharp({
    create: { width: size, height: size, channels: 3, background: '#000000' },
  }).composite([{ input: badge, left: pad, top: pad }]);
  return png(icon);
}

/** Every brand file, by the repository path it is committed at. */
export async function renderBrandFiles(): Promise<Map<string, Buffer | string>> {
  const source = await loadSource();
  const banner = await bannerCut(source);
  const [pdfBanner, ogBadge] = await Promise.all([
    bannerAt(banner, EMBEDDED.pdfBannerHeight),
    badgeAt(source, EMBEDDED.ogBadgeSize),
  ]);

  const entries = await Promise.all(
    [
      [BADGE.path, badgeAt(source, BADGE.size)],
      [BANNER.path, bannerAt(banner, BANNER.height)],
      [EMBEDDED.path, embeddedImagesModule(pdfBanner, ogBadge)],
      [FAVICON.path, favicon(source)],
      [APP_ICONS.any.path, badgeAt(source, APP_ICONS.any.size)],
      [APP_ICONS.apple.path, badgeAt(source, APP_ICONS.apple.size)],
      [APP_ICONS.maskable.path, maskableIcon(source)],
      [`public${EMAIL_LOGO.path}`, bannerAt(banner, EMAIL_LOGO.height * EMAIL_LOGO.scale)],
      [README_LOGO.path, bannerAt(banner, README_LOGO.height)],
      [DOCS_SITE.banner.path, bannerAt(banner, DOCS_SITE.banner.height)],
      [DOCS_SITE.icon.path, badgeAt(source, DOCS_SITE.icon.size)],
      [DOCS_SITE.module, docsBrandModule()],
    ].map(async ([path, data]) => [path, await data] as [string, Buffer | string]),
  );
  return new Map(entries);
}
