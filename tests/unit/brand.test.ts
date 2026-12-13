import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { render } from '@react-email/components';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { renderBrandFiles } from '../../scripts/brand/render';
import { BrandLogo, BrandMark } from '@/components/brand';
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
} from '@/lib/brand/marks';
import { OG_BADGE, PDF_BANNER } from '@/lib/brand/images.generated';
import { assertSourceSize, bannerMaskSvg, BRAND_NOTICE, docsBrandModule } from '@/lib/brand/svg';
import manifest from '@/app/manifest';
import { EmailLayout } from '@/server/email/templates/layout';
import type { EmailSender } from '@/server/email/templates/view';

/** A PNG's width and height, from its IHDR chunk. */
function pngSize(png: Buffer): [number, number] {
  expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

const fromDataUri = (uri: string) => {
  expect(uri.startsWith('data:image/png;base64,')).toBe(true);
  return Buffer.from(uri.slice('data:image/png;base64,'.length), 'base64');
};

/** The PNG frames inside an ICO, from its 16-byte directory entries. */
function icoFrames(ico: Buffer): Buffer[] {
  return Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const entry = 6 + 16 * i;
    const offset = ico.readUInt32LE(entry + 12);
    return ico.subarray(offset, offset + ico.readUInt32LE(entry + 8));
  });
}

/** The brightest channel of every pixel that `where(x, y)` selects. */
async function brightest(png: Buffer, where: (x: number, y: number, size: number) => boolean) {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  let max = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (!where(x, y, info.width)) continue;
      const i = (y * info.width + x) * info.channels;
      max = Math.max(max, data[i]!, data[i + 1]!, data[i + 2]!);
    }
  }
  return max;
}

// ADR-097: the client's PNG, used as it is; every served file is cut from it.
describe('brand source', () => {
  it("is the client's file, its pixels untouched: the banner cut was measured on it", () => {
    const source = readFileSync(LOGO_SOURCE.path);
    expect(pngSize(source)).toEqual([LOGO_SOURCE.size, LOGO_SOURCE.size]);
    expect(createHash('sha256').update(source).digest('hex')).toBe(
      '545b522775698f9f0eb9ef2eb55716932052ded3f6d8836b295b54029f9db368',
    );
  });

  it('refuses a source of another size, since the crop is in its pixels', () => {
    expect(() => assertSourceSize(1254, 1254)).not.toThrow();
    expect(() => assertSourceSize(1024, 1024)).toThrow(/measured on 1254x1254/);
    expect(() => assertSourceSize(1254, 1000)).toThrow(/1254x1000/);
    expect(() => assertSourceSize(undefined, undefined)).toThrow();
  });

  it('crops the banner inside the source, wide enough to read in a header', () => {
    const { left, top, width, height } = BANNER_CROP;
    expect(left + width).toBeLessThanOrEqual(LOGO_SOURCE.size);
    expect(top + height).toBeLessThanOrEqual(LOGO_SOURCE.size);
    expect(width / height).toBeGreaterThan(2);
    expect(bannerWidth(40)).toBe(100);
  });

  it('fades the ring mask out between the fade start and its radius', () => {
    const svg = bannerMaskSvg(1254, BANNER_CROP.maskFadeFrom, BANNER_CROP.maskRadius);
    expect(svg).toContain(`r="${BANNER_CROP.maskRadius}"`);
    expect(svg).toContain(`offset="${BANNER_CROP.maskFadeFrom / BANNER_CROP.maskRadius}"`);
    expect(BANNER_CROP.maskFadeFrom).toBeLessThan(BANNER_CROP.maskRadius);
  });
});

// `pnpm brand:assets` writes these; each test fails when its file is stale.
describe('generated brand files', () => {
  it('cut the banner with no arc of the ring left in its corners', async () => {
    const png = readFileSync(BANNER.path);
    expect(pngSize(png)).toEqual([bannerWidth(BANNER.height), BANNER.height]);
    const corner = (x: number, y: number, w: number) => {
      const edge = w * 0.06;
      const right = x > w - edge;
      const left = x < edge;
      const top = y < BANNER.height * 0.15;
      const bottom = y > BANNER.height * 0.85;
      return (left || right) && (top || bottom);
    };
    // Unmasked, the ring puts 255 in these corners; masked, a faint glow of
    // about 13 is left, invisible on black.
    expect(await brightest(png, corner)).toBeLessThan(40);
    // The word itself is white: something in the middle band is bright.
    expect(await brightest(png, (_, y) => Math.abs(y - BANNER.height / 2) < 10)).toBeGreaterThan(
      240,
    );
  });

  it('keep the badge square at the size next/image resizes from', () => {
    expect(pngSize(readFileSync(BADGE.path))).toEqual([BADGE.size, BADGE.size]);
  });

  it('embed a PDF banner and a share-card badge at the sizes they are drawn', () => {
    expect(pngSize(fromDataUri(PDF_BANNER))).toEqual([
      bannerWidth(EMBEDDED.pdfBannerHeight),
      EMBEDDED.pdfBannerHeight,
    ]);
    expect(pngSize(fromDataUri(OG_BADGE))).toEqual([EMBEDDED.ogBadgeSize, EMBEDDED.ogBadgeSize]);
  });

  it('ship the emailed logo at 3x of the height the email shows, unstretched', () => {
    const height = EMAIL_LOGO.height * EMAIL_LOGO.scale;
    expect(pngSize(readFileSync(`public${EMAIL_LOGO.path}`))).toEqual([
      bannerWidth(height),
      height,
    ]);
  });

  // Sizes alone would miss a moved crop or a changed mask: compare every
  // committed file with what `pnpm brand:assets` renders from the source now.
  // Decoded pixels, not bytes, so a different zlib on CI cannot fail it.
  it('match what pnpm brand:assets renders now, pixel for pixel', async () => {
    const pixels = (png: Buffer) => sharp(png).raw().toBuffer();
    const embedded = (module: string) =>
      [...module.matchAll(/base64,([^']+)'/g)].map((m) => Buffer.from(m[1]!, 'base64'));
    const fresh = await renderBrandFiles();
    expect(fresh.size).toBeGreaterThan(10);
    for (const [path, rendered] of fresh) {
      const committed = readFileSync(path);
      if (path === EMBEDDED.path) {
        const [now, then] = [embedded(String(rendered)), embedded(committed.toString('utf8'))];
        expect(then, path).toHaveLength(2);
        for (const [i, png] of now.entries()) {
          expect((await pixels(then[i]!)).equals(await pixels(png)), path).toBe(true);
        }
      } else if (typeof rendered === 'string') {
        expect(committed.toString('utf8'), path).toBe(rendered);
      } else if (path.endsWith('.ico')) {
        const [now, then] = [icoFrames(rendered), icoFrames(committed)];
        expect(then, path).toHaveLength(now.length);
        for (const [i, png] of now.entries()) {
          expect((await pixels(then[i]!)).equals(await pixels(png)), path).toBe(true);
        }
      } else {
        expect((await pixels(committed)).equals(await pixels(rendered)), path).toBe(true);
      }
    }
  }, 60_000);

  it('give the emailed logo a new name, so Gmail shows no cached Pulse r', () => {
    expect(EMAIL_LOGO.path).not.toBe('/brand/email-logo-ryyvex.png');
    expect(existsSync('public/brand/email-logo-ryyvex.png')).toBe(false);
  });

  it('give the README the banner at 2x of its 64 px', () => {
    expect(pngSize(readFileSync(README_LOGO.path))).toEqual([
      bannerWidth(README_LOGO.height),
      README_LOGO.height,
    ]);
    expect(readFileSync('README.md', 'utf8')).toContain(`<img src="${README_LOGO.path}"`);
  });

  it('give the docs site its banner, its icon and an exact copy of the brand data', () => {
    const { banner, icon, module } = DOCS_SITE;
    expect(pngSize(readFileSync(banner.path))).toEqual([bannerWidth(banner.height), banner.height]);
    expect(pngSize(readFileSync(icon.path))).toEqual([icon.size, icon.size]);
    expect(readFileSync(module, 'utf8')).toBe(docsBrandModule());
  });

  it('leave none of the Pulse r files behind', () => {
    for (const file of [
      'docs-site/app/icon.svg',
      '.github/assets/logo-light.svg',
      '.github/assets/logo-dark.svg',
      'src/app/icon.tsx',
      'src/app/apple-icon.tsx',
    ]) {
      expect([file, existsSync(file)]).toEqual([file, false]);
    }
  });

  it('say in every text file that the artwork is all rights reserved (ADR-091)', () => {
    expect(BRAND_NOTICE).toContain('All rights reserved: see LICENSE.');
    expect(BRAND_NOTICE).not.toMatch(/AGPL|TRADEMARKS/);
    for (const file of [DOCS_SITE.module, EMBEDDED.path]) {
      expect(readFileSync(file, 'utf8'), file).toContain(BRAND_NOTICE);
    }
  });
});

describe('icons', () => {
  it('ship favicon.ico as 16, 32 and 48 px 8-bit RGBA PNG frames', () => {
    const ico = readFileSync(FAVICON.path);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => ico.readUInt8(6 + 16 * i));
    expect(sizes).toEqual([...FAVICON.sizes]);
    for (let i = 0; i < count; i++) {
      const offset = ico.readUInt32LE(6 + 16 * i + 12);
      expect(ico.subarray(offset + 1, offset + 4).toString('latin1')).toBe('PNG');
      // IHDR bit depth and colour type: 8 and 6 (RGBA), or the build fails.
      expect([ico.readUInt8(offset + 24), ico.readUInt8(offset + 25)]).toEqual([8, 6]);
    }
  });

  it('ship each app icon square at its size', () => {
    for (const icon of [APP_ICONS.any, APP_ICONS.apple, APP_ICONS.maskable]) {
      expect([icon.path, pngSize(readFileSync(icon.path))]).toEqual([
        icon.path,
        [icon.size, icon.size],
      ]);
    }
  });

  // Launchers may crop a maskable icon to a circle of radius 40% of its side.
  it('keep everything on the maskable icon inside the safe circle', async () => {
    const outside = (x: number, y: number, size: number) =>
      Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) > size * 0.4;
    expect(await brightest(readFileSync(APP_ICONS.maskable.path), outside)).toBeLessThan(12);
  });

  it('fail that check for the plain icon, whose ring runs to the edge', async () => {
    const outside = (x: number, y: number, size: number) =>
      Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) > size * 0.4;
    expect(await brightest(readFileSync(APP_ICONS.any.path), outside)).toBeGreaterThan(200);
  });

  it('list the plain, maskable and Apple icons, each served from a real file', () => {
    const icons = manifest().icons ?? [];
    expect(icons.map((i) => [i.src, i.purpose])).toEqual([
      ['/icon.png', 'any'],
      ['/brand/icon-maskable.png', 'maskable'],
      ['/apple-icon.png', undefined],
    ]);
    expect(APP_ICONS.any.path).toBe('src/app/icon.png');
    expect(APP_ICONS.apple.path).toBe('src/app/apple-icon.png');
    expect(`public${APP_ICONS.maskable.url}`).toBe(APP_ICONS.maskable.path);
  });
});

describe('<BrandLogo> and <BrandMark>', () => {
  it('are decorative by default: an empty alt, so the link around names it', () => {
    for (const el of [h(BrandLogo, { height: 36 }), h(BrandMark, { height: 128 })]) {
      expect(renderToStaticMarkup(el)).toContain('alt=""');
    }
  });

  it('carry the name when the logo is the only label', () => {
    expect(renderToStaticMarkup(h(BrandLogo, { height: 36, title: 'Ryyvex' }))).toContain(
      'alt="Ryyvex"',
    );
  });

  it('size the banner from its height, and round the badge to its ring', () => {
    const logo = renderToStaticMarkup(h(BrandLogo, { height: 40 }));
    expect(logo).toContain(`width="${bannerWidth(40)}"`);
    expect(logo).toContain('height="40"');
    const mark = renderToStaticMarkup(h(BrandMark, { height: 128 }));
    expect(mark).toContain('rounded-full');
    expect(mark).toContain('width="128"');
  });
});

describe('email header', () => {
  it('shows the hosted logo at its display size, named for blocked images', async () => {
    const sender: EmailSender = {
      siteUrl: 'https://ryyvex.org',
      contactEmail: null,
      contactPhone: null,
      organizerName: 'Ryyvex',
      organizerAddress: null,
    };
    const html = await render(h(EmailLayout, { preview: 'p', sender, children: 'body' }));
    const img = /<img[^>]*>/.exec(html)?.[0] ?? '';
    expect(img).toContain(`src="https://ryyvex.org${EMAIL_LOGO.path}"`);
    expect(img).toContain(`width="${EMAIL_LOGO.width}"`);
    expect(img).toContain(`height="${EMAIL_LOGO.height}"`);
    expect(img).toContain('alt="Ryyvex"');
  });
});
