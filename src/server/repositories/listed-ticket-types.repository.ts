import { and, asc, eq, gt, inArray, lt, desc, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { events, listedTicketTypes } from '@/db/schema';
import { EventNotFoundError, EventNotListedError } from '@/server/lib/errors';
import { isListed } from '@/server/lib/event-listing';

/**
 * The only module that touches Drizzle for `listed_ticket_types` (ADR-098):
 * the prices a listed-only event shows, while its tickets sell elsewhere.
 * Nothing that sells reads this table (orders, holds, promos, fulfilment,
 * the door); a unit test keeps those services from importing this module.
 */

export type ListedTicketTypeRecord = typeof listedTicketTypes.$inferSelect;

export interface ListedTicketTypeFields {
  name: string;
  /** Integer paisa (Invariant 1); only ever formatted for display. */
  pricePaisa: number;
  note: string | null;
}

export interface ListedTicketTypesRepository {
  /** One event's rows in display order. */
  listByEvent(eventId: string): Promise<ListedTicketTypeRecord[]>;
  /** Every row of every given event in one query (cards must not query per event). */
  listByEvents(eventIds: string[]): Promise<ListedTicketTypeRecord[]>;
  findById(id: string): Promise<ListedTicketTypeRecord | null>;
  /**
   * Appends a row at the end of the event's list.
   * @throws EventNotFoundError, EventNotListedError when the event is not listed only.
   */
  insert(eventId: string, fields: ListedTicketTypeFields): Promise<ListedTicketTypeRecord>;
  /**
   * Resolves null when the event has no row with this id. Every write names
   * the event too, so a row id can never reach another event's list.
   */
  update(
    eventId: string,
    id: string,
    fields: ListedTicketTypeFields,
  ): Promise<ListedTicketTypeRecord | null>;
  /** Resolves false when the event has no row with this id. */
  delete(eventId: string, id: string): Promise<boolean>;
  /**
   * Swaps the row with its neighbour above or below. Resolves false when
   * the event has no such row or it is already first/last.
   */
  move(eventId: string, id: string, direction: 'up' | 'down'): Promise<boolean>;
}

const displayOrder = [asc(listedTicketTypes.position), asc(listedTicketTypes.createdAt)];

export const listedTicketTypesRepository: ListedTicketTypesRepository = {
  listByEvent(eventId) {
    return db
      .select()
      .from(listedTicketTypes)
      .where(eq(listedTicketTypes.eventId, eventId))
      .orderBy(...displayOrder);
  },

  listByEvents(eventIds) {
    if (eventIds.length === 0) return Promise.resolve([]);
    return db
      .select()
      .from(listedTicketTypes)
      .where(inArray(listedTicketTypes.eventId, eventIds))
      .orderBy(...displayOrder);
  },

  async findById(id) {
    const [row] = await db
      .select()
      .from(listedTicketTypes)
      .where(eq(listedTicketTypes.id, id))
      .limit(1);
    return row ?? null;
  },

  insert(eventId, fields) {
    return db.transaction(async (tx) => {
      // NO KEY UPDATE, not SHARE: it also serialises two inserts computing the
      // next position, and conflicts with a listing change in progress.
      const [event] = await tx
        .select({ externalTicketUrl: events.externalTicketUrl })
        .from(events)
        .where(eq(events.id, eventId))
        .for('no key update');
      if (!event) throw new EventNotFoundError(eventId);
      if (!isListed(event)) throw new EventNotListedError(eventId);

      const [last] = await tx
        .select({ max: sql<number>`coalesce(max(${listedTicketTypes.position}), 0)::int` })
        .from(listedTicketTypes)
        .where(eq(listedTicketTypes.eventId, eventId));
      const [row] = await tx
        .insert(listedTicketTypes)
        .values({ eventId, ...fields, position: (last?.max ?? 0) + 1 })
        .returning();
      if (!row) throw new Error('insert returned no row');
      return row;
    });
  },

  async update(eventId, id, fields) {
    const [row] = await db
      .update(listedTicketTypes)
      .set({ ...fields, updatedAt: new Date() })
      .where(and(eq(listedTicketTypes.id, id), eq(listedTicketTypes.eventId, eventId)))
      .returning();
    return row ?? null;
  },

  async delete(eventId, id) {
    const rows = await db
      .delete(listedTicketTypes)
      .where(and(eq(listedTicketTypes.id, id), eq(listedTicketTypes.eventId, eventId)))
      .returning({ id: listedTicketTypes.id });
    return rows.length > 0;
  },

  move(eventId, id, direction) {
    return db.transaction(async (tx) => {
      // One reorder per event at a time, so two swaps never read the same
      // positions and leave duplicates. The row is read under the lock.
      await tx
        .select({ id: events.id })
        .from(events)
        .where(eq(events.id, eventId))
        .for('no key update');
      const [row] = await tx
        .select()
        .from(listedTicketTypes)
        .where(and(eq(listedTicketTypes.id, id), eq(listedTicketTypes.eventId, eventId)))
        .limit(1);
      if (!row) return false;

      const up = direction === 'up';
      const [neighbour] = await tx
        .select()
        .from(listedTicketTypes)
        .where(
          and(
            eq(listedTicketTypes.eventId, row.eventId),
            up
              ? lt(listedTicketTypes.position, row.position)
              : gt(listedTicketTypes.position, row.position),
          ),
        )
        .orderBy(up ? desc(listedTicketTypes.position) : asc(listedTicketTypes.position))
        .limit(1);
      if (!neighbour) return false;

      const at = new Date();
      await tx
        .update(listedTicketTypes)
        .set({ position: neighbour.position, updatedAt: at })
        .where(eq(listedTicketTypes.id, row.id));
      await tx
        .update(listedTicketTypes)
        .set({ position: row.position, updatedAt: at })
        .where(eq(listedTicketTypes.id, neighbour.id));
      return true;
    });
  },
};
