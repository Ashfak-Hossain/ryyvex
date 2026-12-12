# Brand

The name and the logo are all rights reserved, like the code: see
[LICENSE](../LICENSE).

The Ryyvex identity: the client's logo and the site's three colours. The
logo is the client's PNG, used as it is ([ADR-097](decisions/097-client-logo-png.md)).
Everything that shows it reads
[src/lib/brand/marks.ts](../src/lib/brand/marks.ts), so a change there
reaches the site, the icons, the emails and the share image together.

## The logo

A white and purple **RYYVEX** with a swoosh, inside a glowing purple ring,
on black: a 1254 px square PNG with no transparency, supplied by the client
on 2026-12-12 and committed with its pixels unchanged in
[src/lib/brand/source/](../src/lib/brand/source/) (only its embedded
metadata was removed). It is never redrawn or recoloured. Two cuts are made from it:

| Cut        | Use                                                                | What it is                                                   |
| ---------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| **Badge**  | Square places: favicon, app icons, share card stub, missing cover  | The whole square, ring and all; shown round on dark grounds  |
| **Banner** | Horizontal places: header, footer, admin, door, email, PDF, README | The word and swoosh, cropped (`BANNER_CROP`), about 2.5 to 1 |

In the badge the word is about an eighth of the height, so it is unreadable
below about 200 px; the banner exists for that reason. The crop alone would
catch arcs of the ring in its corners, so the ring is painted black first
by a mask that fades out in the dark gap between the swoosh's glow (which
ends 540 px from the centre) and the ring (from 565). The logo's own pixels
are untouched.

Both cuts are black tiles. They sit on light and dark backgrounds alike,
with slightly rounded corners on the banner.

## Colours

The site's own palette. The logo's purple is not part of it (the owner
chose to change only the logo, ADR-097).

| Name     | Hex       | Role                                               |
| -------- | --------- | -------------------------------------------------- |
| Charcoal | `#1C1A17` | Ink on paper; the background for dark uses         |
| Paper    | `#FBFAF8` | Background; ink on charcoal                        |
| Marigold | `#EDA43C` | The site's accent; the share card's ground (below) |

## In code

- **Web:** `BrandLogo` (banner) and `BrandMark` (badge) in
  [src/components/brand.tsx](../src/components/brand.tsx), through
  `next/image`. Pass `height`, the tallest it is shown in CSS px, and size
  the box with a height class (`h-9`); the width follows. Decorative by
  default: give `title` where the logo is the only label. Shown 36–48 px
  high, where the word is 13–17 px.
- **App icons:** `src/app/icon.png` (512 px) and `src/app/apple-icon.png`
  (180 px), the badge. The badge's ring runs to the edge, so the manifest's
  maskable icon is a separate file, `public/brand/icon-maskable.png`: the
  badge at 78% on black, inside the 40%-radius safe circle launchers may
  crop to.
- **Favicon** (`src/app/favicon.ico`, 16/32/48 px): the badge, downsized.
  At 16 px it reads as a purple ring; the word is lost.
- **Share image** (`opengraph-image`, ADR-092): a ticket stub. A charcoal
  ticket, 44 px inside a **marigold ground**, with a perforation 845 px in:
  the headline on the main part (Archivo ExtraBold, the only place that
  face is used), and the badge, round, with `ryyvex.org` on the stub.
- **Email header** (`public/brand/email-logo-ryyvex-neon.png`,
  `EMAIL_LOGO`): the banner, shown 40 px high and drawn at 3x. A hosted PNG
  because mail apps drop SVG. Its alt text, `Ryyvex`, is what shows with
  images blocked. Gmail caches images by URL: if the logo changes, give the
  file a new name.
- **Ticket PDF**: the banner, 26 pt high, top right. Embedded as a data
  URI with the share card's badge
  (`src/lib/brand/images.generated.ts`), so neither the web image nor the
  worker reads a file for it.
- **README**: `.github/assets/logo.png`, the banner at 2x of its 64 px.
- **Developer docs site**: the banner in the nav
  (`docs-site/components/brand-logo.tsx`, from
  `docs-site/public/brand/banner.png`) and on its share images, and the
  badge as its icon (`docs-site/app/icon.png`). The docs site is its own
  package, so it reads a generated copy of the brand data
  (`docs-site/lib/brand.generated.ts`).

**After the source logo changes**, measure the new file (where the word's
glow ends and the ring starts), update `LOGO_SOURCE` and `BANNER_CROP`, then
run `pnpm brand:assets`. The script refuses a source of another size, since
the crop is in its pixels. `tests/unit/brand.test.ts` fails while any
generated file is stale, and checks that the banner's corners hold no ring
and that nothing on the maskable icon falls outside its safe circle.

## Don't

- Redraw, recolour, stretch or rotate the logo, or add effects to it.
- Use the badge where the word must be read under about 200 px; use the
  banner.
- Put the logo on a coloured ground without its black tile.
- Set "RYYVEX" in live text in place of the logo.
