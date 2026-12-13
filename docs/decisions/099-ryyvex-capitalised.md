---
id: ADR-099
title: 'The name is written "Ryyvex" wherever a person reads it'
date: 2026-12-13
status: accepted
area: Public site
supersedes: [ADR-092]
extends: [ADR-097]
---

# ADR-099 — The name is written "Ryyvex" wherever a person reads it

**Context:** The rename (ADR-092) kept the name lowercase in the UI, as
`echoandaura` had been: the page titles, the footer, the emails and the
JSON-LD organizer all said "ryyvex". The client's logo (ADR-097) spells it
in capitals, and prose and the organizer name already said "Ryyvex", so
search results, browser tabs and the footer disagreed with the logo. On
2026-12-13 the owner chose one spelling: "Ryyvex" everywhere.

**Decision:** Every place a person reads the name says "Ryyvex":
`SITE_NAME` in [seo.ts](../../src/lib/seo.ts) (titles, `og:site_name`, the
manifest), `BRAND_NAME` in
[structured-data.ts](../../src/lib/structured-data.ts), the English and
Bangla copy, the emails, the ticket PDF, the admin pages and the
two-factor issuer. Identifiers stay lowercase: domains and URLs, Redis
keys, file and image names, the ICS `PRODID` and `UID`, packages and
containers. [brand-casing.test.ts](../../tests/unit/brand-casing.test.ts)
fails if a lowercase "ryyvex" comes back into `src/` as a word.

The email sender's display name is not in the code: it is the `EMAIL_FROM`
setting on the server, changed there by the owner.

**Rejected:**

- Lowercase everywhere, the logo aside: the logo is the client's, and the
  name beside it would not match.
- Changing only the JSON-LD (the first plan, B1): titles and the footer
  would still disagree with what search engines show.

**Consequences:** The two-factor issuer changes only the label of a code
scanned from now on. An authenticator set up earlier keeps its "ryyvex"
entry and its codes, because the issuer is not part of the check. A test
that pins a string with the name in it must use "Ryyvex".

**Revisit when:** the client changes how the name is written.
