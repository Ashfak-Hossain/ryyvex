---
id: ADR-097
title: "The client's logo, as their PNG: a badge and a banner cut from it"
date: 2026-12-13
status: partly-superseded
area: Public site
supersedes: []
extends: [ADR-042, ADR-092]
---

# ADR-097 — The client's logo, as their PNG: a badge and a banner cut from it

The choice to keep the site's light charcoal and marigold look, and the
share card's marigold ground, are replaced by
[ADR-100](100-neon-dark-redesign.md): the public site goes dark in the
logo's purple, and the banner sits on it without its black tile. The cuts,
the files and how they are made remain in force.

**Context:** The rename (ADR-092) came with a logo of our own, Pulse r: a
lowercase r, an echo of it and a marigold dot, drawn as SVG paths. On
2026-12-12 the client sent the logo they require: a white and purple
"RYYVEX" with a swoosh, inside a glowing ring, on black. It is a
1254 px square PNG with no transparency. The owner chose to use it as it
is (no redraw, no vector) and to change only the logo, keeping the site's
light charcoal and marigold look. The square has a limit: the word is
about an eighth of its height, so at the header's 24 px it would be 3 px
tall.

**Decision:** The client's file is committed with its pixels unchanged
([source](../../src/lib/brand/source/)); only its embedded metadata, a
record of the tool that made it, was removed. `pnpm brand:assets` cuts
every served file from it ([marks.ts](../../src/lib/brand/marks.ts)):

- **The badge**, the whole square, for square places: the favicon, the
  app icons, the share card's stub, and the stand-in for a missing cover.
  Shown round where it sits on charcoal, so no black corners show.
- **The banner**, the word and the swoosh cropped out of the square, for
  every horizontal place: the header and footer, admin, sign-in, the door,
  the email header, the ticket PDF, the README and the docs site. The crop
  alone would catch arcs of the ring, so the ring is painted black first,
  with a mask that fades out in the dark gap between the swoosh's glow and
  the ring. The logo's own pixels are untouched. The word is about a third
  of the banner's height, readable at the 36–40 px it is shown.

Both are black tiles, on light and dark backgrounds alike. The web uses
`next/image` with the files imported statically, and the optimizer accepts
local images only from `/_next/static/media/`, where those land. The
ticket PDF and the share card embed theirs as data URIs
(`src/lib/brand/images.generated.ts`), so neither the web image nor the
worker has to ship a PNG beside the code (the worker once failed every
ticket email over a missing file, 2026-09-28). The maskable app icon is a
separate file with the badge shrunk to 78% on black, because the ring runs
to the edge and launchers may crop to a circle of 40% of the side. The
emailed logo has a new file name, because Gmail caches images by URL.

**Rejected:**

- The square everywhere: unreadable at header sizes, or a header twice as
  tall.
- Redrawing it as SVG, or asking the client for a vector: the owner chose
  the PNG as it is.
- A purple accent to match: the owner chose to change only the logo.
- Shipping the PNGs beside the code for the PDF and the share card: one
  more file each image must carry, and the build's check that Next traced
  nothing unexpected (ADR-036) would have to allow it.

**Consequences:** The favicon at 16 px is a purple ring with the word lost,
as any square with text would be. The printed ticket gets a black tile
where it had black ink on white; on a black-and-white printer the word
still prints light on dark. The PDF grows by about 15 KB. BRAND.md's
rules for the mark and the wordmark are gone; marigold is now only an
accent in the site's look, and the share card keeps its marigold ground.
A new source file must be measured again: the crop is in its pixels, and
the script refuses another size.

**Revisit when:** the client sends a new logo or a vector file, or the
site's colours change to match the logo.
