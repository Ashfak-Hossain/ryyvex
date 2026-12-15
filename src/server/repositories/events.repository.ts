import { and, asc, count, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import type { DbExecutor } from '@/db/executor';
import { eventSponsors, events, listedTicketTypes, ticketTypes } from '@/db/schema';
import { EventSlugTakenError, SponsorNotFoundError } from '@/server/lib/errors';
import type { EventStatus } from '@/server/lib/event-status';
import {
  findPostgresError,
  isForeignKeyViolation,
  isUniqueViolation,
} from '@/server/lib/pg-errors';

/**
 * The only module that touches Drizzle for `events` (architecture rule:
 * repositories own DB access; services call repositories). The interface is
 * what services depend on, so unit tests supply an in-memory fake.
 */

export type EventRecord = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type EventPatch = Partial<
  Pick<
    NewEvent,
    | 'title'
    | 'slug'
    | 'description'
    | 'venue'
    | 'venueHidden'
    | 'venueArea'
    | 'hideAvailability'
    | 'startsAt'
    | 'endsAt'
    | 'registrationOpensAt'
    | 'registrationClosesAt'
    | 'presentingSponsorId'
    | 'externalTicketUrl'
  >
>;

/**
 * What decides whether "tickets sold elsewhere" may change (ADR-098), read
 * under the event's row lock so nothing can add a ticket type in between.
 */
export interface ListingSnapshot {
  status: EventStatus;
  externalTicketUrl: string | null;
  ticketTypeCount: number;
  listedTicketTypeCount: number;
}

export interface EventsRepository {
  list(): Promise<EventRecord[]>;
  /** Events in any of `statuses`, soonest first (the public read model). */
  listByStatus(statuses: EventStatus[]): Promise<EventRecord[]>;
  findById(id: string): Promise<EventRecord | null>;
  findBySlug(slug: string): Promise<EventRecord | null>;
  /**
   * With `sponsorIds`, the event's Sponsors-card links (ADR-101) are written
   * in the same transaction.
   * @throws EventSlugTakenError when the slug is already in use,
   *   SponsorNotFoundError when the presenting sponsor or a linked one does
   *   not exist.
   */
  insert(values: NewEvent, sponsorIds?: readonly string[]): Promise<EventRecord>;
  /**
   * Resolves null when no row has this id.
   *
   * With `guard`, the row is locked (FOR NO KEY UPDATE) and `guard` sees its
   * listing snapshot before the write, inside the same transaction: it
   * throws to refuse. Ticket-type inserts lock the same row (FOR SHARE), so
   * a listing change and a new ticket type can never both slip through.
   *
   * With `sponsorIds`, the event's sponsor links are replaced by exactly
   * that set in the same transaction (ADR-101): all of it or none of it.
   * Omitted: the links are left as they are.
   * @throws EventSlugTakenError, SponsorNotFoundError, or whatever `guard` throws
   */
  update(
    id: string,
    patch: EventPatch,
    guard?: (current: ListingSnapshot) => void,
    sponsorIds?: readonly string[],
  ): Promise<EventRecord | null>;
  /**
   * Conditional status change: succeeds only if the row is still in `from`.
   * Resolves null when it is not (changed concurrently, or no such event).
   *
   * With `listed`, the row must also still be of that kind (ADR-098): publish
   * checked readiness for one kind, so a listing change in between must make
   * the write miss, not publish the other kind unchecked.
   */
  transitionStatus(
    id: string,
    from: EventStatus,
    to: EventStatus,
    expect?: { listed: boolean },
  ): Promise<EventRecord | null>;
  /** Sets (or clears, with null) the cover image key. Resolves null when no row has this id. */
  setImageKey(id: string, imageKey: string | null): Promise<EventRecord | null>;
}

// Constraint names as generated in drizzle/0000_*.sql and 0021_*.sql.
const SLUG_UNIQUE = 'events_slug_unique';
const PRESENTING_SPONSOR_FK = 'events_presenting_sponsor_id_sponsors_id_fk';
// drizzle/0029_*.sql (ADR-101).
const LINKED_SPONSOR_FK = 'event_sponsors_sponsor_id_sponsors_id_fk';
const UUID_IN_DETAIL = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// Slug uniqueness and the presenting sponsor's existence are enforced by
// the DB, never by a read-then-write check: a sponsor deleted while the
// event form was open surfaces here, as the foreign-key violation.
function rethrowWriteConflict(err: unknown, values: EventPatch): never {
  if (values.slug !== undefined && isUniqueViolation(err, SLUG_UNIQUE)) {
    throw new EventSlugTakenError(values.slug);
  }
  if (values.presentingSponsorId && isForeignKeyViolation(err, PRESENTING_SPONSOR_FK)) {
    throw new SponsorNotFoundError(values.presentingSponsorId);
  }
  if (isForeignKeyViolation(err, LINKED_SPONSOR_FK)) {
    // Postgres names the missing key in the detail: "Key (sponsor_id)=(…) is not present".
    const detail = findPostgresError(err)?.detail ?? '';
    throw new SponsorNotFoundError(UUID_IN_DETAIL.exec(detail)?.[0] ?? 'unknown');
  }
  throw err;
}

/**
 * Replaces an event's sponsor links with exactly `sponsorIds` (ADR-101).
 * Delete-then-insert inside the caller's transaction: the set is small (the
 * form caps it), and a missing sponsor fails the insert's foreign key, which
 * rolls the whole save back.
 */
async function replaceSponsorLinks(
  tx: DbExecutor,
  eventId: string,
  sponsorIds: readonly string[],
): Promise<void> {
  await tx.delete(eventSponsors).where(eq(eventSponsors.eventId, eventId));
  if (sponsorIds.length === 0) return;
  await tx.insert(eventSponsors).values(sponsorIds.map((sponsorId) => ({ eventId, sponsorId })));
}

export const eventsRepository: EventsRepository = {
  list() {
    return db.select().from(events).orderBy(desc(events.startsAt));
  },

  listByStatus(statuses) {
    if (statuses.length === 0) return Promise.resolve([]);
    return db
      .select()
      .from(events)
      .where(inArray(events.status, statuses))
      .orderBy(asc(events.startsAt));
  },

  async findById(id) {
    const [row] = await db.select().from(events).where(eq(events.id, id)).limit(1);
    return row ?? null;
  },

  async findBySlug(slug) {
    const [row] = await db.select().from(events).where(eq(events.slug, slug)).limit(1);
    return row ?? null;
  },

  async insert(values, sponsorIds) {
    try {
      // A new event has no links to replace: with none ticked, one statement.
      if (!sponsorIds?.length) {
        const [row] = await db.insert(events).values(values).returning();
        if (!row) throw new Error('insert returned no row');
        return row;
      }
      return await db.transaction(async (tx) => {
        const [row] = await tx.insert(events).values(values).returning();
        if (!row) throw new Error('insert returned no row');
        if (sponsorIds) await replaceSponsorLinks(tx, row.id, sponsorIds);
        return row;
      });
    } catch (err: unknown) {
      rethrowWriteConflict(err, values);
    }
  },

  async update(id, patch, guard, sponsorIds) {
    try {
      if (!guard && !sponsorIds) {
        const [row] = await db
          .update(events)
          .set({ ...patch, updatedAt: new Date() })
          .where(eq(events.id, id))
          .returning();
        return row ?? null;
      }
      if (!guard) {
        return await db.transaction(async (tx) => {
          const [row] = await tx
            .update(events)
            .set({ ...patch, updatedAt: new Date() })
            .where(eq(events.id, id))
            .returning();
          if (!row) return null;
          if (sponsorIds) await replaceSponsorLinks(tx, id, sponsorIds);
          return row;
        });
      }
      return await db.transaction(async (tx) => {
        const [locked] = await tx
          .select({ status: events.status, externalTicketUrl: events.externalTicketUrl })
          .from(events)
          .where(eq(events.id, id))
          // NO KEY UPDATE, not UPDATE: it still conflicts with a ticket-type
          // insert's FOR SHARE, but not with the FOR KEY SHARE every order,
          // ticket and door insert takes for its foreign key, so an admin save
          // never queues behind live sales or scans.
          .for('no key update');
        if (!locked) return null;
        const [types] = await tx
          .select({ n: count() })
          .from(ticketTypes)
          .where(eq(ticketTypes.eventId, id));
        const [listed] = await tx
          .select({ n: count() })
          .from(listedTicketTypes)
          .where(eq(listedTicketTypes.eventId, id));
        guard({
          ...locked,
          ticketTypeCount: types?.n ?? 0,
          listedTicketTypeCount: listed?.n ?? 0,
        });
        const [row] = await tx
          .update(events)
          .set({ ...patch, updatedAt: new Date() })
          .where(eq(events.id, id))
          .returning();
        if (!row) return null;
        if (sponsorIds) await replaceSponsorLinks(tx, id, sponsorIds);
        return row;
      });
    } catch (err: unknown) {
      rethrowWriteConflict(err, patch);
    }
  },

  async transitionStatus(id, from, to, expect) {
    // The `status = from` predicate makes this atomic: two admin tabs both
    // publishing can't both succeed, and no read-then-write window exists.
    const kind =
      expect === undefined
        ? undefined
        : expect.listed
          ? isNotNull(events.externalTicketUrl)
          : isNull(events.externalTicketUrl);
    const [row] = await db
      .update(events)
      .set({ status: to, updatedAt: new Date() })
      .where(and(eq(events.id, id), eq(events.status, from), kind))
      .returning();
    return row ?? null;
  },

  async setImageKey(id, imageKey) {
    const [row] = await db
      .update(events)
      .set({ imageKey, updatedAt: new Date() })
      .where(eq(events.id, id))
      .returning();
    return row ?? null;
  },
};
