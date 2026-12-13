---
id: ADR-098
title: 'Listed-only events: shown here, tickets sold elsewhere'
date: 2026-12-13
status: accepted
area: Public site
supersedes: []
extends: [ADR-009, ADR-012, ADR-042]
---

# ADR-098 — Listed-only events: shown here, tickets sold elsewhere

**Context:** The owner wants Khar 14 (18 Dec 2026, Khar Nights) on Ryyvex,
but its tickets sell on Quicket alone. Ryyvex must not sell, hold or scan a
single ticket for it. Until now every published event sold here: publishing
needed a ticket type, and a ticket type opens registration and bKash. The
page should still show the prices, as rows like a selling event's (Standing
৳300, Gallery ৳500, Seating ৳700).

**Decision:** One nullable column, `events.external_ticket_url`, marks an
event as listed-only. A CHECK allows only `https://` with no spaces, and the
form also parses it. Code asks `isListed` in
[event-listing.ts](../../src/server/lib/event-listing.ts), never the column
directly.

- **Prices live in their own table,** `listed_ticket_types`: name,
  `price_paisa`, an optional note and a position, with no quantity, window or
  counter. Nothing that sells reads it. A unit test fails if an order,
  inventory, fulfilment, door or report module imports listed code
  ([boundary test](../../tests/unit/listed-ticket-types.boundary.test.ts)).
- **Selling refuses it in the service, before the database.** `createOrder`
  checks the event first and throws `RegistrationClosedError('listed')`.
  `eventPhase` returns a new `listed` phase (a past event is still `past`),
  so the register route 404s. Door passes are refused, and the reports
  overview and dashboard cards leave listed events out.
- **The repositories keep the two kinds apart, under a row lock.** A listed
  event can't get a ticket type, and an event with one can't become listed.
  The event update takes `FOR NO KEY UPDATE` on the event row and checks
  inside the lock. A ticket-type insert takes `FOR SHARE` on the same row.
  So when both run at once, one waits and then sees the other's change
  ([events.listing test](../../tests/integration/events.listing.test.ts),
  25 rounds). Not `FOR UPDATE`: that would also block the `FOR KEY SHARE`
  every order, ticket and door insert takes for its foreign key, so an admin
  saving the event would queue behind live sales and scans.
- **The switch changes only on a draft.** A published or archived event
  keeps its kind. Only its link can be edited.
- **Publishing a listed event** needs a cover and a future start, but no
  ticket type and no registration window
  ([publish-readiness.ts](../../src/server/lib/publish-readiness.ts)).
- **The public side links out once.** Cards link to the Ryyvex event page and
  say "Tickets on quicket.com" with the lowest listed price. On the event
  page the only button is "Get tickets on quicket.com ↗", which opens a new
  tab with `rel="noopener"` but no `noreferrer`, so the organizer's site can
  tell the buyer came from Ryyvex. The JSON-LD `offers` point to that URL.

**Rejected:**

- Prices as one free-text line: the owner wanted real rows, in the same look
  as a selling event's.
- Listed rows in `ticket_types` with a flag: every money and inventory
  query would need to remember the flag. One miss would let a buyer reserve
  a listed seat (Invariants 2 and 5).
- A separate `kind` column beside the URL: two fields that could disagree.
- Allowing the switch on a published event: a live page would change from
  selling to not selling (or back) while buyers have it open.
- Cards linking straight to the ticket site: the event page is where the
  buyer learns it is sold elsewhere before leaving.

**Consequences:** Two tables now hold "ticket types". A reviewer must check
that new selling code never reads `listed_ticket_types`, and the boundary
test checks the imports. To change an event's kind, the owner unpublishes
it and removes the other kind's rows first. Ryyvex shows the organizer's
prices without checking them; if the price on the ticket site changes, the
admin edits the row here too. The site has one organizer, so a listed event's
JSON-LD `organizer` is the same one as every other event's.

The separation is in the repositories, not in a database constraint. An image
from before this change would add a ticket type to a listed event without
asking. So before rolling production back past it, unpublish every listed
event.

**Revisit when:** one event sells some tiers here and some elsewhere, or a
listed event needs check-in on Ryyvex's door.
