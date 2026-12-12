// Writes every brand file from the client's PNG (docs/BRAND.md, ADR-097):
// `pnpm brand:assets`. Run it after the source logo changes; the rendering
// itself is in render.ts, which the brand tests run too.
//   src/lib/brand/images/badge.png   the whole square, for next/image
//   src/lib/brand/images/banner.png  the word and swoosh, for next/image
//   src/lib/brand/images.generated.ts embedded copies: ticket PDF, share card
//   src/app/favicon.ico              16, 32 and 48 px PNGs in one ICO container
//   src/app/icon.png, apple-icon.png the app icons
//   public/brand/icon-maskable.png   the badge inside the maskable safe circle
//   public/brand/email-logo-*.png    the banner, for email headers
//   .github/assets/logo.png          the banner, for the README
//   docs-site/...                    the nav banner, the icon and a data copy
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { renderBrandFiles } from './render';

async function main(): Promise<void> {
  for (const [path, data] of await renderBrandFiles()) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
    console.log(`${path}: ${data.length} bytes`);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
