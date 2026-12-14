---
id: ADR-100
title: "The public site goes dark: the logo's purple, one colour per event, motion that stops when asked"
date: 2026-12-13
status: accepted
area: Public site
supersedes: [ADR-020, ADR-031, ADR-097]
extends: [ADR-007, ADR-042]
---

# ADR-100 — The public site goes dark: the logo's purple, one colour per event, motion that stops when asked

**Context:** The public site is light paper, charcoal ink and a marigold
accent (ADR-020), and the client's logo, a purple ring on black, sits on it
as a black tile (ADR-097). On 2026-12-13 the owner said it looks like a
legacy app and asked for the feel of a ticketing site people use every day,
in our own design. The owner chose the direction on a design canvas. Its palette is called "Neon Dark" (palette A), and the
canvas shows the home hero, the footer, and the hero in four event colours,
on desktop and phone. Some choices outlast any one page: the palette, what
an event may recolour, the motion libraries, and what happens when a reader
asks for less motion. This record fixes them before the build (V1a–V1d),
so no slice argues them again.

**Decision:**

- **One dark theme for the public site, from the logo's purple.** No
  light mode and no toggle. The admin, the emails and the ticket PDF keep
  their current look. Print keeps black on white. The tokens, with their
  contrast on the ground:

  | Token       | Hex       | Role                          | Contrast               |
  | ----------- | --------- | ----------------------------- | ---------------------- |
  | Ground      | `#0B0A10` | Page background               | —                      |
  | Night       | `#07060B` | Hero and footer bands         | —                      |
  | Surface     | `#15131D` | Cards, panels                 | —                      |
  | Text        | `#F5F3FA` | Body text                     | 17.9:1                 |
  | Muted       | `#A9A3BA` | Secondary text                | 8.1:1 (7.6 on surface) |
  | Accent      | `#B47AFF` | Primary button, nav underline | 6.7:1                  |
  | Accent text | `#C9A3FF` | Links, dates, "see all"       | 9.5:1                  |
  | On accent   | `#14081F` | Text on the primary button    | 6.6:1 on accent        |
  | Border      | `#2C2839` | Card and header edges         | decorative             |
  | Control     | `#716A88` | Outlined buttons, inputs      | 3.9:1 (3.6 on surface) |
  | Focus       | `#E6CCFF` | Focus ring                    | 13.6:1                 |

  Statuses keep colours of their own (on sale `#4AD89E`, few left
  `#FFBA52`), never the accent.

- **Marigold is retired.** It is no longer the accent, the "deal" tint
  (ADR-020) or the share card's ground.
- **The focus ring is a 3 px `#E6CCFF` outline, 2 px out.** It replaces
  ADR-031's marigold ring with a charcoal fill. ADR-031's rule still
  holds: the ring passes WCAG 1.4.11's 3:1 on every surface it can sit on.
- **The logo sits on the dark with `mix-blend-mode: screen`.** The banner's
  black tile disappears and its pixels stay unchanged (ADR-097 still
  applies to the files). On a light ground, as in the emails and the PDF,
  it keeps its tile.
- **The ticket-stub share card stays, in purple** (ADR-042's image). The
  marigold ground becomes accent `#B47AFF`, and the ticket becomes surface
  `#15131D`. The layout and the badge on the stub don't change.
- **Each event has one colour, chosen from a set of presets.** The admin
  picks one of about six swatches, and violet is the default. Each swatch
  carries four shades: the accent (`--ev-rgb`), a text shade (`--ev-text`),
  a deep shade for the poster's ground (`--ev-deep`) and an ink for the
  poster's title (`--ev-ink`). They are set as CSS variables on a class
  rendered by the server, so the edge cache serves one page for everyone.
  The colour appears only in the hero (on the home page and in the event
  page's title band): the rings and their glow, the poster's shadow, the
  eyebrow, the chips and the stub. Buttons, links, the nav underline and
  the focus ring stay brand purple on every event, and so does the
  **Get tickets** button.

  When a cover is uploaded (ADR-007), the server finds its dominant colour
  with `sharp`, which is already a dependency, and preselects the nearest
  swatch. The admin can still change it. The first four swatches:

  | Swatch  | Accent    | Text      | Deep      | Ink       |
  | ------- | --------- | --------- | --------- | --------- |
  | Violet  | `#B47AFF` | `#C9A3FF` | `#1A0D2E` | `#F3E8FF` |
  | Crimson | `#FF4D6D` | `#FF8FA3` | `#2B0911` | `#FFE5EA` |
  | Teal    | `#2DD4BF` | `#7BE8D8` | `#04241F` | `#E0FBF6` |
  | Amber   | `#FFB020` | `#FFC966` | `#2A1A04` | `#FFF3DA` |

  Every pair checked so far is at least 6.0:1. The pairs are text on
  `#07060B`, the poster's text on its ground, and `#14081F` on the accent.
  The slice that adds the event's colour picks the last swatches. A unit
  test checks every swatch against those same pairs, so a new swatch can't
  ship below AA.

- **Motion:** each choice below adds as little as possible.
  - [Lenis](https://github.com/darkroomengineering/lenis) 1.3.30 smooths
    scrolling with the mouse wheel only. Touch keeps the phone's native
    scroll.
  - [Motion](https://motion.dev) 15, loaded through `LazyMotion` with
    `domAnimation`, drives the few effects that need JavaScript: the
    poster tilting with the pointer and the hero flattening on scroll.
    (Amended 2026-12-14, V1c: the flattening is drawn by the rings'
    canvas, which already reads the scroll each frame, so Motion drives
    only the tilt.)
  - Reveals on scroll are CSS only (`animation-timeline: view()` behind
    `@supports`). In a browser without it the content shows at once,
    never hidden waiting for a script.
  - The hero's rings are drawn on a `<canvas>` that stops drawing when off
    screen or when the tab is hidden.
- **Reduced motion means still frames.** With `prefers-reduced-motion`,
  Lenis is never started, and the canvas draws one frame and stops. The
  CSS turns off every animation and transition. The page looks the same,
  only without movement.
- **The footer's art is a raster image:** an engraving of a night concert,
  generated in Ideogram and chosen by the owner. It is served at several
  sizes as AVIF and WebP, loaded lazily near the footer, and given a fixed
  height (`max(300px, 42.87cqi)`; 47.84cqi for the first art, replaced
  2026-12-13 by a 2986 x 1280 one) so nothing shifts when it arrives. The
  light running up the beams is drawn over it on a canvas, under the same
  reduced-motion and off-screen rules.
- **The same rules as before still apply:**
  - no prices from the client
  - AA contrast
  - 12-hour Dhaka time
  - Bangla
  - no layout shift
  - the edge cache rules

  The type is Inter for text and Archivo for display. Noto Sans Bengali
  and Geist Mono stay. All four load through `next/font`, subset.

**Rejected:**

- **Keeping light charcoal and marigold** (ADR-097's choice): the owner
  found it dated.
- **The canvas's other palettes and navy (T1):** the owner chose the
  logo's purple on near-black.
- **A light/dark toggle:** two themes to design, test and check for
  contrast, for a site visited a few times per event.
- **An event colour taken from the cover and adjusted to pass AA, with an
  admin override** (the first recommendation): browns and greys come out
  muddy, and every new colour would need contrast fixed at runtime.
- **A free colour picker:** the admin could pick a colour that fails AA.
- **A preset per kind of event** (music, fight night): events have no
  category, and adding one is a slice of its own.
- **Get tickets in the event's colour:** the main action should look the
  same on every event. The canvas kept it as an option, and the owner
  turned it down.
- **Lenis on touch:** it fights the phone's own momentum and gains
  nothing there.
- **Reveals driven by JavaScript:** they hide content until a script runs.
  CSS does the same with no script.
- **The code-drawn footer engraving:** the owner wanted something more
  realistic.

**Consequences:**

- Every public component is restyled (V1a–V1d). The empty section cards
  wait for the slices that fill them (P5, P1, P2–P4).
- The canvas sets the direction but is not the spec. The review's five
  fixes apply:
  - one ticket type per order in the panel
  - no category on events
  - no "runs every event" organizer card on listed events
  - no strike-through on a sold-out price
  - the banner in the header
- Two new runtime dependencies: Lenis and Motion.
- Adding a colour to events means a migration and an edit in the admin
  event editor.
- BRAND.md is rewritten: the palette, the share card, the event swatches,
  and no marigold.
- Every e2e screenshot changes.
- The admin stays light, so the site and its admin no longer look alike.
- The footer art is the heaviest file on the page, so its sizes and lazy
  loading matter.
- Reviewers now check:
  - new colours come from the tokens
  - an event's colour never reaches a button, a link or the focus ring
  - every animation has a reduced-motion still

**Revisit when:** the client changes their brand colours, the admin or
emails move to the dark look, an event needs a colour the presets cannot
give, or events get a category.
