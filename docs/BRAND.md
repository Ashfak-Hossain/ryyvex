# Brand

The name and the logo are all rights reserved, like the code: see
[LICENSE](../LICENSE).

The Ryyvex identity: the client's logo, a dark palette taken from its
purple, and one colour per event. The logo is the client's PNG, used as it
is ([ADR-097](decisions/097-client-logo-png.md)). The palette, the event
colours and the motion rules are
[ADR-100](decisions/100-neon-dark-redesign.md). Everything that shows the
logo reads [src/lib/brand/marks.ts](../src/lib/brand/marks.ts), so a change
there reaches the site, the icons, the emails and the share image together.

> **Changing over.** ADR-100 was decided on 2026-12-13. V1a turned the public
> site dark: the tokens, Inter, the header, the footer and its art, and Lenis.
> V1b–V1d rebuild the pages themselves, and the share card is purple. Each
> part below that is not built yet is marked with the slice that builds it.
> New work follows this page, not the old palette.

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

Both cuts are black tiles. On the public site's dark ground they are drawn
with `mix-blend-mode: screen`, so the black adds nothing and the tile
disappears without an edge. On a light ground (the admin, the
emails, the ticket PDF) they keep the tile, with slightly rounded corners
on the banner.

## Colours

The public site has one theme, dark. There is no light mode and no toggle.
The admin, the emails and the ticket PDF keep their light look, and print
is black on white. Contrast is measured on the ground, `#0B0A10`.

| Name        | Hex       | Role                                                           | Contrast               |
| ----------- | --------- | -------------------------------------------------------------- | ---------------------- |
| Ground      | `#0B0A10` | Page background                                                | —                      |
| Night       | `#07060B` | Hero and footer bands                                          | —                      |
| Surface     | `#15131D` | Cards, panels, the ticket stub                                 | —                      |
| Text        | `#F5F3FA` | Body text                                                      | 17.9:1                 |
| Muted       | `#A9A3BA` | Secondary text, labels                                         | 8.1:1 (7.6 on surface) |
| Accent      | `#B47AFF` | The primary button, the nav underline, the share card's ground | 6.7:1                  |
| Accent text | `#C9A3FF` | Links, dates, "see all"                                        | 9.5:1                  |
| On accent   | `#14081F` | Text on the primary button                                     | 6.6:1 on accent        |
| Border      | `#2C2839` | Card and header edges                                          | decorative             |
| Control     | `#716A88` | Outlined buttons, inputs                                       | 3.9:1 (3.6 on surface) |
| Focus       | `#E6CCFF` | The focus ring: 3 px, 2 px out                                 | 13.6:1                 |

Statuses have colours of their own and never borrow the accent: on sale
`#4AD89E` on `#10281F`, few left `#FFBA52` on `#2D2112`, sold out
`#D9D4E6` on `#24212E`. The accent is the logo's purple, near enough: it
is for the one main action on a page, not decoration. Marigold is retired.

## Event colours

Each event has one colour, picked by the admin from a set of swatches;
violet is the default _(a later V1 slice)_. When a cover is uploaded, the server
finds its dominant colour and preselects the nearest swatch. A swatch is
four shades, set as CSS variables on the hero:

| Swatch  | Accent `--ev-rgb` | Text `--ev-text` | Deep `--ev-deep` | Ink `--ev-ink` |
| ------- | ----------------- | ---------------- | ---------------- | -------------- |
| Violet  | `#B47AFF`         | `#C9A3FF`        | `#1A0D2E`        | `#F3E8FF`      |
| Crimson | `#FF4D6D`         | `#FF8FA3`        | `#2B0911`        | `#FFE5EA`      |
| Teal    | `#2DD4BF`         | `#7BE8D8`        | `#04241F`        | `#E0FBF6`      |
| Amber   | `#FFB020`         | `#FFC966`        | `#2A1A04`        | `#FFF3DA`      |

The last one or two swatches are added with the event colour slice. Every
swatch must pass, at 4.5:1 or more: its text on `#07060B`, its ink on its
deep, and `#14081F` on its accent. A unit test checks them all.

**The event colour paints only the hero** (the home hero and the event
page's title band): the rings and their glow, the poster's ground and
shadow, the eyebrow and its dot, the chips and the ticket stub's border.
**It never paints** a button, a link, the nav underline or the focus ring:
those are brand purple on every event, Get tickets included. Event cards
(home, /events) stay in the site's colours too.

## Type

Inter for text, Archivo for display (headings, the hero title, the
countdown digits), Noto Sans Bengali for Bangla, Geist Mono where code or
references are shown. All four load through `next/font`, subset. Archivo ExtraBold is also the share card's headline face.

## Motion

Motion adds a little life and never hides content
([ADR-100](decisions/100-neon-dark-redesign.md)):

- **Scrolling:** Lenis smooths the mouse wheel only; touch keeps the
  phone's own scroll.
- **The poster tilting with the pointer:** Motion, through `LazyMotion`,
  with a mouse only.
- **The hero flattening on scroll:** drawn by the rings' own canvas (the
  ellipses squash and spread as the hero leaves), so it needs no Motion.
- **The home hero's entrance:** the title rises once on load and the
  eyebrow's dot pulses, in CSS. The title only moves, never fades.
- **Reveals on scroll:** CSS only (`animation-timeline: view()`). A card
  rises into place and never fades: text at the fold stays at full contrast
  even if the reader never scrolls. Without support, the content is simply
  there.
- **Canvases** (the light on the footer art; the home hero's rings) stop
  drawing off screen and in a hidden tab.
- **Reduced motion is a still frame.** With `prefers-reduced-motion`, no
  Lenis, no canvas loop (the footer's picture is its own still; the rings
  draw one frame and stop), no animations or transitions. Every new
  animation needs its still.

## The footer art

An engraving of a night concert in Dhaka, in violet on black, seen from
behind the crowd: the stage between two truss towers, a fan of beams rising
from each tower and crossing above it, the skyline behind and phones held
up in the crowd (generated, then picked by the owner; replaced 2026-12-13).
It is drawn over the footer's night with `mix-blend-mode: screen`, so its
black must be true black: `pnpm brand:footer-art <art>` maps the paper's
grain to 0, writes the sizes and cuts the beams-only copy the light runs
up. Served as AVIF and WebP at several widths, loaded lazily near the
footer, in a box of fixed height (`max(300px, 42.87cqi)`, the art's
2986 x 1280 shape) so nothing moves when it arrives. From `lg` the © and
legal row is one line, laid over the art's foot on a fade to the night.
Below `lg` it stacks into three lines, taller than the gap under the stage,
so it sits under the art instead and the stage stays in view.

## In code

- **Web:** `BrandLogo` (banner) and `BrandMark` (badge) in
  [src/components/brand.tsx](../src/components/brand.tsx), through
  `next/image`. Pass `height`, the tallest it is shown in CSS px, and size
  the box with a height class (`h-9`); the width follows. Decorative by
  default: give `title` where the logo is the only label. Shown 36–48 px
  high, where the word is 13–17 px.
- **Colours:** the tokens live in `src/app/globals.css` as CSS variables
  and are used through Tailwind's theme, never as hex in a component. The public roots carry
  `data-theme="dark"`; `:root` keeps the light values the admin uses.
  The one exception is where CSS can't reach: the web manifest's splash
  (ground `#0B0A10`) and the phone's browser bar (night `#07060B`) carry hex
  copies in `src/lib/brand/site-colors.ts`, which a unit test keeps equal to
  the tokens.
- **Title bands:** every public page that is not an event opens with
  `PageBand` (`src/components/public/page-band.tsx`): night with the
  brand's violet glow, an accent-text eyebrow, the Archivo title and a
  muted lead. Never an event's colour: that stays in the hero and the
  event page's own band. The 404 and the error page sit on the same glow.
  The buyer's pages (register, order, find my order, sign-in, My orders)
  use it too, at the `form` width that lines up with their 640 px column.
- **Status messages:** every callout in the buyer flow is a `Notice`
  (`src/components/public/notice.tsx`): a tone (info, success, warning,
  danger or neutral) in the status colours, with a bar on its leading edge.
  Phase notices, "You're in", a rejection reason and a form's error banner
  all use it. Never the accent: a message must not look like a button.
- **The ticket page** is a stub: the event and the attendee above a dashed
  tear line with a notch cut into each edge (the page ground, no ring), the
  QR below. The QR stays black on white, whatever the theme, so every
  scanner reads it. The stub takes the
  brand's border, never the event's colour.
- **App icons:** `src/app/icon.png` (512 px) and `src/app/apple-icon.png`
  (180 px), the badge. The badge's ring runs to the edge, so the manifest's
  maskable icon is a separate file, `public/brand/icon-maskable.png`: the
  badge at 78% on black, inside the 40%-radius safe circle launchers may
  crop to.
- **Favicon** (`src/app/favicon.ico`, 16/32/48 px): the badge, downsized.
  At 16 px it reads as a purple ring; the word is lost.
- **Share image** (`opengraph-image`, ADR-042): a ticket stub. A surface
  `#15131D` ticket, 44 px inside an **accent `#B47AFF` ground**, with a
  perforation 845 px in: the headline on the main part (Archivo ExtraBold),
  and the badge, round, with `ryyvex.org` on the stub.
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
- Put the logo on a coloured ground without its black tile. On the dark
  ground use `screen`, not a cut-out.
- Set "RYYVEX" in live text in place of the logo.
- Use marigold, or any colour outside the tables above.
- Let an event's colour reach a button, a link, the focus ring, a
  `Notice` or the ticket page.
- Put the ticket's QR on anything but white.
- Add an event colour by hand: add a swatch, with its four shades, and let
  the test check it.
- Ship an animation without its reduced-motion still.
