import {
  type CoverImageMeta,
  coverImageKey,
  isCoverKeyForEvent,
  validateCoverImage,
} from '@/server/lib/cover-image';
import {
  CoverImageNotUploadedError,
  EventListingChangeError,
  EventNotFoundError,
  EventNotPublishableError,
  EventStatusConflictError,
} from '@/server/lib/errors';
import { descriptionToHtml } from '@/server/lib/description';
import { type EventListing, eventListing, isListed } from '@/server/lib/event-listing';
import { type EventStatus, assertEventTransition } from '@/server/lib/event-status';
import { type OfferSummary, offerSummary } from '@/server/lib/event-offer';
import { type EventPhase, eventPhase } from '@/server/lib/event-phase';
import {
  type HomeSelection,
  selectArchiveEvents,
  selectHomeEvents,
  selectUpcomingEvents,
} from '@/server/lib/home-events';
import { type PublishProblem, publishReadiness } from '@/server/lib/publish-readiness';
import { defaultRegistrationWindow } from '@/server/lib/registration-window';
import { slugify } from '@/server/lib/slug';
import type {
  EventPatch,
  EventRecord,
  EventsRepository,
  ListingSnapshot,
} from '@/server/repositories/events.repository';
import type {
  ListedTicketTypeRecord,
  ListedTicketTypesRepository,
} from '@/server/repositories/listed-ticket-types.repository';
import type {
  TicketTypeRecord,
  TicketTypesRepository,
} from '@/server/repositories/ticket-types.repository';
import type { ObjectStorage, UploadTarget } from '@/server/storage/object-storage';
import { forPublic } from '@/server/lib/venue';

/**
 * Event business rules. Built by a factory that receives its repositories,
 * so this module never imports the database: unit tests pass in-memory
 * fakes and a fixed clock; `src/server/container.ts` wires the real ones.
 *
 * Events are created as `draft`. Status moves go through `changeEventStatus`
 * only: the state machine in event-status.ts decides what is legal, the
 * readiness check decides whether publishing is allowed, and the repository
 * applies the change with a conditional UPDATE.
 */

/** What the read models need of listed ticket types (ADR-098). */
export type ListedTicketTypesReader = Pick<
  ListedTicketTypesRepository,
  'listByEvent' | 'listByEvents'
>;

export interface EventsServiceOptions {
  /** Injectable clock for the readiness check. */
  now?: () => Date;
  /** Where a failed best-effort cleanup is reported. */
  warn?: (message: string, err: unknown) => void;
}

export interface CreateEventInput {
  title: string;
  /** Optional explicit URL slug; derived from the title when omitted. */
  slug?: string;
  description?: string;
  venue?: string;
  /** Private venue: public pages show `venueArea` and a note instead (ADR-029). */
  venueHidden?: boolean;
  venueArea?: string;
  /** ADR-055: never show the public how many tickets are left. */
  hideAvailability?: boolean;
  startsAt: Date;
  endsAt?: Date;
  /** Either registration bound left undefined falls back to the 20/5-day rule. */
  registrationOpensAt?: Date;
  registrationClosesAt?: Date;
  /**
   * "Presented by" on the event page (Canvas 6, N11); null or omitted for
   * none. Any sponsor may be picked, hidden ones too — the page shows only
   * an active one, so hiding a sponsor never needs every event edited.
   */
  presentingSponsorId?: string | null;
  /**
   * ADR-101: the sponsors in the event page's Sponsors card. The full set:
   * an update replaces the links with exactly these. Omitted: left as they
   * are. Any sponsor may be linked, hidden or event-only ones too; the
   * presenter is dropped from the set, since the title band shows it.
   */
  sponsorIds?: readonly string[];
  /**
   * ADR-098: set for a listed-only event (tickets sold on this https page).
   * Such an event stores no registration window: it never opens one here.
   */
  externalTicketUrl?: string | null;
}

export type UpdateEventInput = CreateEventInput;

/** One event as the home page and /events show it: hero, event card or past row. */
export interface HomeEvent {
  event: EventRecord;
  phase: EventPhase;
  /**
   * From-price, Early Bird and the row to highlight, by the one rule the
   * event page uses too (`offerSummary`), so a card and the page it links
   * to always quote the same price.
   */
  offer: OfferSummary;
  /** Tickets still available across every type (the hero's "112 tickets left"). */
  availableTotal: number;
  coverUrl: string | null;
  /** Set for a listed-only event: cards say "Tickets on <host>" instead of selling (ADR-098). */
  listing: EventListing | null;
}

/** One past event as the archive lists it. */
export interface ArchiveEvent {
  event: EventRecord;
  coverUrl: string | null;
}

export function createEventsService(
  repo: EventsRepository,
  ticketTypes: TicketTypesRepository,
  listedTicketTypes: ListedTicketTypesReader,
  storage: ObjectStorage,
  { now = () => new Date(), warn = console.warn }: EventsServiceOptions = {},
) {
  async function getEvent(id: string): Promise<EventRecord> {
    const event = await repo.findById(id);
    if (!event) throw new EventNotFoundError(id);
    return event;
  }

  async function readinessOf(event: EventRecord): Promise<PublishProblem[]> {
    const types = await ticketTypes.listByEvent(event.id);
    return publishReadiness({
      event,
      ticketTypeCount: types.length,
      now: now(),
    });
  }

  return {
    listEvents(): Promise<EventRecord[]> {
      return repo.list();
    },

    getEvent,

    /**
     * The public read model (A2). Only published and archived events have a
     * page: archived ones keep their URL so links shared on Facebook stay
     * alive. Drafts are invisible — the same not-found as an unknown slug.
     * @throws EventNotFoundError
     */
    async getPublicEvent(slug: string): Promise<{
      event: EventRecord;
      ticketTypes: TicketTypeRecord[];
      /** A listed-only event's prices, shown only (ADR-098); empty otherwise. */
      listedTicketTypes: ListedTicketTypeRecord[];
    }> {
      const event = await repo.findBySlug(slug);
      if (!event || event.status === 'draft') throw new EventNotFoundError(slug);
      const listed = isListed(event);
      // Public read model: a private venue never leaves the server (ADR-029).
      return {
        event: forPublic(event),
        // A listed event has no ticket types (the repositories refuse them);
        // not even reading them keeps the page from ever offering one.
        ticketTypes: listed ? [] : await ticketTypes.listByEvent(event.id),
        listedTicketTypes: listed ? await listedTicketTypes.listByEvent(event.id) : [],
      };
    },

    /**
     * The home page read model (A1): hero, "also upcoming", past strip.
     * One events query, one ticket-types query for every event shown —
     * never a query per event.
     */
    async getHomePage(at: Date = now()): Promise<HomeSelection<HomeEvent>> {
      const visible = (await repo.listByStatus(['published', 'archived'])).map(forPublic);
      const picked = selectHomeEvents(visible, at);
      const shown = [picked.featured, ...picked.alsoUpcoming, ...picked.past].filter(
        (e): e is EventRecord => e !== null,
      );
      const decorate = await decorator(shown, at);

      return {
        featured: picked.featured ? decorate(picked.featured) : null,
        alsoUpcoming: picked.alsoUpcoming.map(decorate),
        upcomingTotal: picked.upcomingTotal,
        past: picked.past.map(decorate),
      };
    },

    /**
     * The /events read model: every upcoming published event, soonest
     * first, decorated like the home page's cards. One events query, one
     * ticket-types query.
     */
    async getUpcomingPage(at: Date = now()): Promise<HomeEvent[]> {
      const published = (await repo.listByStatus(['published'])).map(forPublic);
      const upcoming = selectUpcomingEvents(published, at);
      return upcoming.map(await decorator(upcoming, at));
    },

    /**
     * The sitemap (ADR-042): every event with a public page — published or
     * archived, never a draft — and when it last changed.
     */
    async getSitemapEvents(): Promise<{ slug: string; updatedAt: Date }[]> {
      const visible = await repo.listByStatus(['published', 'archived']);
      return visible.map((e) => ({ slug: e.slug, updatedAt: e.updatedAt }));
    },

    /**
     * The archive read model (A6): everything that has happened, newest
     * first. One events query; no capacity query, nothing here is on sale.
     */
    async getArchivePage(at: Date = now()): Promise<ArchiveEvent[]> {
      const visible = (await repo.listByStatus(['published', 'archived'])).map(forPublic);
      return selectArchiveEvents(visible, at).map((event) => ({
        event,
        coverUrl: event.imageKey ? storage.publicUrl(event.imageKey) : null,
      }));
    },

    /**
     * @throws EventSlugTakenError on a duplicate slug, SponsorNotFoundError
     *   when the presenting or a linked sponsor no longer exists (both from
     *   the repository).
     */
    createEvent(input: CreateEventInput): Promise<EventRecord> {
      // A new event is a draft with no ticket types of either kind, so it
      // may start out listed without the guard `updateEvent` needs.
      return repo.insert(
        {
          title: input.title,
          slug: input.slug ?? slugify(input.title),
          description: cleanDescription(input.description),
          ...venueFields(input),
          hideAvailability: input.hideAvailability ?? false,
          startsAt: input.startsAt,
          endsAt: input.endsAt ?? null,
          ...listingFields(input),
          presentingSponsorId: input.presentingSponsorId ?? null,
        },
        linkedSponsors(input),
      );
    },

    /**
     * Full-form update: every field is replaced with what the form submitted.
     * A cleared registration bound falls back to the default rule again, and
     * a cleared slug is re-derived from the (possibly new) title.
     * @throws EventNotFoundError, EventSlugTakenError, SponsorNotFoundError
     */
    async updateEvent(id: string, input: UpdateEventInput): Promise<EventRecord> {
      const listing = listingFields(input);
      const patch: EventPatch = {
        title: input.title,
        slug: input.slug ?? slugify(input.title),
        description: cleanDescription(input.description),
        ...venueFields(input),
        hideAvailability: input.hideAvailability ?? false,
        startsAt: input.startsAt,
        endsAt: input.endsAt ?? null,
        ...listing,
        presentingSponsorId: input.presentingSponsorId ?? null,
      };
      // From the full-form fields, which always carry the link (or null).
      const wantListed = isListed(listing);
      // Checked under the event's row lock (see the repository), so a
      // ticket type added at the same moment can't slip past it.
      const updated = await repo.update(
        id,
        patch,
        (current) => assertListingChangeAllowed(id, current, wantListed),
        linkedSponsors(input),
      );
      if (!updated) throw new EventNotFoundError(id);
      return updated;
    },

    /** What currently blocks publishing (empty = ready). Shown on the edit page. */
    async publishReadinessFor(id: string): Promise<PublishProblem[]> {
      return readinessOf(await getEvent(id));
    },

    /**
     * The only way an event's status changes.
     * @throws EventNotFoundError, InvalidEventTransitionError,
     *   EventNotPublishableError, EventStatusConflictError
     */
    async changeEventStatus(id: string, to: EventStatus): Promise<EventRecord> {
      const event = await getEvent(id);
      assertEventTransition(event.status, to);

      if (to === 'published') {
        const problems = await readinessOf(event);
        if (problems.length > 0) {
          throw new EventNotPublishableError(problems.map((p) => p.message));
        }
      }

      // Conditional on the status, and the kind (ADR-098), we validated
      // against; null means one of them moved.
      const updated = await repo.transitionStatus(id, event.status, to, {
        listed: isListed(event),
      });
      if (!updated) throw new EventStatusConflictError(id);
      return updated;
    },

    /** Public URL for the cover image, or null when none is set. */
    coverImageUrl(event: Pick<EventRecord, 'imageKey'>): string | null {
      return event.imageKey ? storage.publicUrl(event.imageKey) : null;
    },

    /**
     * Step 1 of the upload: validate what the browser says it will send and
     * presign a PUT bound to exactly that type and size.
     * @throws EventNotFoundError, CoverImageInvalidError
     */
    async createCoverUpload(id: string, meta: CoverImageMeta): Promise<UploadTarget> {
      await getEvent(id);
      validateCoverImage(meta);
      return storage.createUploadUrl({
        key: coverImageKey(id, meta.contentType),
        contentType: meta.contentType,
        size: meta.size,
      });
    },

    /**
     * Step 3: the browser reports the key it uploaded to. Trust nothing —
     * the key must be one this event could have been issued, the object must
     * exist, and what storage received must pass the same validation. The
     * old object is deleted only after the row points at the new one, and
     * never inside a transaction (Invariant 7).
     * @throws EventNotFoundError, CoverImageNotUploadedError, CoverImageInvalidError
     */
    async setCoverImage(id: string, key: string): Promise<EventRecord> {
      const event = await getEvent(id);
      if (!isCoverKeyForEvent(key, id)) throw new CoverImageNotUploadedError(key);

      const info = await storage.head(key);
      if (!info || info.contentType === undefined || info.size === undefined) {
        throw new CoverImageNotUploadedError(key);
      }
      validateCoverImage({ contentType: info.contentType, size: info.size });

      const updated = await repo.setImageKey(id, key);
      if (!updated) throw new EventNotFoundError(id);

      if (event.imageKey && event.imageKey !== key) await bestEffortDelete(event.imageKey);
      return updated;
    },

    /** @throws EventNotFoundError */
    async removeCoverImage(id: string): Promise<EventRecord> {
      const event = await getEvent(id);
      const updated = await repo.setImageKey(id, null);
      if (!updated) throw new EventNotFoundError(id);
      if (event.imageKey) await bestEffortDelete(event.imageKey);
      return updated;
    },
  };

  /**
   * Phase, offer and cover for every event a listing shows, from ONE
   * ticket-types query for all of them: lists must never do a query per
   * event (N+1 as the events table grows).
   */
  async function decorator(
    events: readonly EventRecord[],
    at: Date,
  ): Promise<(event: EventRecord) => HomeEvent> {
    // Ordered by created_at like `listByEvent`, so offerSummary breaks a
    // price tie the same way here as on the event page.
    const sellingIds = events.filter((e) => !isListed(e)).map((e) => e.id);
    const listedIds = events.filter(isListed).map((e) => e.id);
    const [sellable, listedRows] = await Promise.all([
      ticketTypes.listByEvents(sellingIds),
      listedTicketTypes.listByEvents(listedIds),
    ]);
    const typesByEvent = groupByEvent(sellable);
    const listedByEvent = groupByEvent(listedRows);
    return (event) => {
      const types = typesByEvent.get(event.id) ?? [];
      // Same sum as the event page: stock left across every type, whether
      // or not its own window is open (eventPhase decides what that means).
      const availableTotal = types.reduce(
        (n, t) => n + Math.max(0, t.quantityTotal - t.quantitySold - t.quantityReserved),
        0,
      );
      return {
        event,
        phase: eventPhase({ event, availableTotal, now: at }),
        offer: offerSummary(types, event, at),
        availableTotal,
        coverUrl: event.imageKey ? storage.publicUrl(event.imageKey) : null,
        listing: eventListing(event, listedByEvent.get(event.id) ?? []),
      };
    };
  }

  // Writes only ever store allowlisted HTML (ADR-010): editor output is
  // sanitised, plain text is wrapped in paragraphs, an empty editor is NULL.
  function cleanDescription(raw: string | undefined): string | null {
    return descriptionToHtml(raw);
  }

  // An orphaned object costs a few KB; a failed delete must never undo a
  // successful row update, so it is logged rather than thrown.
  async function bestEffortDelete(key: string): Promise<void> {
    try {
      await storage.delete(key);
    } catch (err: unknown) {
      warn(`events.service: could not delete old cover image ${key}`, err);
    }
  }
}

export type EventsService = ReturnType<typeof createEventsService>;

/**
 * ADR-098: a listed-only event keeps no registration window (it never opens
 * one here); any other event gets the 20/5-day default for a missing bound.
 */
function listingFields(input: CreateEventInput) {
  const externalTicketUrl = input.externalTicketUrl ?? null;
  if (externalTicketUrl !== null) {
    return { externalTicketUrl, registrationOpensAt: null, registrationClosesAt: null };
  }
  const defaults = defaultRegistrationWindow(input.startsAt);
  return {
    externalTicketUrl,
    registrationOpensAt: input.registrationOpensAt ?? defaults.registrationOpensAt,
    registrationClosesAt: input.registrationClosesAt ?? defaults.registrationClosesAt,
  };
}

/**
 * ADR-098: "tickets sold elsewhere" may change only on a draft, and only
 * once the other kind of ticket type is gone. A public event therefore
 * never switches between selling here and not selling here, and a listed
 * event can never end up with a ticket type Ryyvex would sell.
 * @throws EventListingChangeError
 */
function assertListingChangeAllowed(
  id: string,
  current: ListingSnapshot,
  wantListed: boolean,
): void {
  if (isListed(current) === wantListed) return;
  if (current.status !== 'draft') throw new EventListingChangeError(id, 'not_draft');
  if (wantListed && current.ticketTypeCount > 0) {
    throw new EventListingChangeError(id, 'has_ticket_types');
  }
  if (!wantListed && current.listedTicketTypeCount > 0) {
    throw new EventListingChangeError(id, 'has_listed_ticket_types');
  }
}

function groupByEvent<T extends { eventId: string }>(rows: readonly T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.eventId);
    if (list) list.push(row);
    else map.set(row.eventId, [row]);
  }
  return map;
}

/** The area only means something while the venue is private; a public venue stores none. */
function venueFields(input: CreateEventInput) {
  const venueHidden = input.venueHidden ?? false;
  return {
    venue: input.venue ?? null,
    venueHidden,
    venueArea: venueHidden ? (input.venueArea ?? null) : null,
  };
}

/**
 * The Sponsors-card links to write (ADR-101): each id once, the presenter
 * left out (the title band already shows it, and one sponsor twice on a page
 * reads as a mistake). Undefined when the input carries none: leave them.
 */
function linkedSponsors(input: CreateEventInput): string[] | undefined {
  if (input.sponsorIds === undefined) return undefined;
  const presenter = input.presentingSponsorId ?? null;
  return [...new Set(input.sponsorIds)].filter((id) => id !== presenter);
}
