---
id: ADR-101
title: 'Sponsors per event: a scope on the sponsor, links on the event'
date: 2026-12-15
status: accepted
area: Public site
supersedes: []
extends: [ADR-032]
---

# ADR-101 — Sponsors per event: a scope on the sponsor, links on the event

**Context:** Sponsors were one site-wide list (ADR-032). Every active one
showed in the home page's "Supported by" and in the footer of every page.
An event could name one of them as its presenter
(`events.presenting_sponsor_id`), and the event page found it in that same
active list. So a sponsor of one night had to be on the whole site: the
presenter of one listed event showed in every footer. On 2026-12-13 the
owner asked for sponsors per event, with a Sponsors card on the event page.

**Decision:**

- **A scope on the sponsor.** `sponsors.scope` is `site` (the default,
  every sponsor before this) or `event`. Site-wide sponsors show as before.
  An event-only sponsor shows only on the events that link it, never in the
  footer or "Supported by" (`listPublic` reads `scope = 'site'`).
- **The presenting level stays the site's.** It is the one headline slot
  on the home page, so an event-only sponsor can't hold it: it would take
  the slot and show nowhere. The form refuses it, and the CHECK
  `sponsors_event_scope_not_presenting` backstops it. The admin form drops
  the option when "Its events only" is chosen, and says why.
- **The presenter keeps its column.** `events.presenting_sponsor_id` is
  still "Presented by" in the title band. Any sponsor can present an event,
  an event-only one too. The page reads the presenter by id, so it no
  longer depends on the site-wide list.
- **The card's sponsors are links in `event_sponsors`** (event, sponsor),
  with no role and no position. The card groups them by the sponsor's own
  level and orders them by its own position. Positions stay one dense
  1…n count per level across both scopes, so an event's card can show
  gaps in the numbers, never a different order. A site-wide presenting partner
  linked to an event is drawn there as a partner. The presenter is left out
  of the card, so no sponsor shows twice on a page.
- **Links are written with the event.** The event form sends the full set
  of ticks. The events repository replaces the links in the same
  transaction as the event row
  ([events.repository.ts](../../src/server/repositories/events.repository.ts)).
  A sponsor deleted while the form was open fails the foreign key, the
  whole save rolls back, and the form says which field to fix. Deleting a
  sponsor or an event deletes its links (ON DELETE CASCADE).
- **Hidden sponsors show nowhere.** A hidden sponsor keeps its links and
  its presenter slots, as before, so hiding one never means editing every
  event.

**Rejected:**

- **The presenter as a role in `event_sponsors`:** it means copying every
  event's presenter into the new table and dropping the column. That's a
  data migration, and a rollback to the previous image would lose the
  presenters. The column already does the job.
- **A role and a position per link:** ordering sponsors separately on each
  event is more admin work than one event needs. Their site-wide level and
  order are enough. Add them if an event ever needs its own order.
- **Event-only sponsors outside the `sponsors` table:** two logo pipelines
  and two admin screens for one kind of thing.
- **Making the level nullable for event-only sponsors:** every read and the
  ordering code would need a "no level" case. The level still says how big
  the tile is.

**Consequences:**

- The migration only adds things: an enum, a column with a constant
  default, a CHECK on a small table, a new table. An older image ignores
  them, so rolling back keeps the data safe. It does show event-only
  sponsors in the footer and "Supported by" again, because the older image
  doesn't read `scope`, until the newer image is redeployed.
- To take a one-event sponsor off the footer, the owner sets it to "Its
  events only". It stays that event's presenter.
- An event-only sponsor that no event links shows nowhere. The admin list
  marks these sponsors "Events only".
- The event form gets longer: one checkbox per sponsor, capped at 24 ticked.
- A reviewer now checks that the footer and "Supported by" read
  `listPublic` (site-wide only), and the event page reads `listForEvent`.

**Revisit when:** an event needs its own order or its own levels for its
sponsors, or an event-only sponsor should present on the home page.
