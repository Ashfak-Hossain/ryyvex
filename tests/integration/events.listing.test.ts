import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, queryClient } from '@/db/client';
import * as schema from '@/db/schema';
import {
  EventIsListedError,
  EventListingChangeError,
  EventNotListedError,
} from '@/server/lib/errors';
import { eventsRepository } from '@/server/repositories/events.repository';
import { listedTicketTypesRepository } from '@/server/repositories/listed-ticket-types.repository';
import { ticketTypesRepository } from '@/server/repositories/ticket-types.repository';
import { createEventsService } from '@/server/services/events.service';
import type { ObjectStorage } from '@/server/storage/object-storage';

/**
 * ADR-098 on Postgres: a listed-only event can never also have a ticket
 * type Ryyvex sells. The service decides the rule; the repositories apply
 * it under a lock on the event row, so it holds even when "tickets sold
 * elsewhere" and "add ticket type" race each other.
 */

const QUICKET = 'https://quicket.com.bd/e/khar-14';
const unusedStorage = new Proxy({} as ObjectStorage, {
  get: () => () => {
    throw new Error('storage is not used here');
  },
});
const events = createEventsService(
  eventsRepository,
  ticketTypesRepository,
  listedTicketTypesRepository,
  unusedStorage,
);

const startsAt = new Date('2027-01-20T13:00:00Z');
const ids: string[] = [];

async function draft(externalTicketUrl: string | null = null) {
  const event = await events.createEvent({
    title: 'Listing test',
    slug: `listing-${randomUUID()}`,
    startsAt,
    externalTicketUrl,
  });
  ids.push(event.id);
  return event;
}

const ticketType = (eventId: string) => ({
  eventId,
  name: 'General',
  pricePaisa: 30_000,
  quantityTotal: 10,
  salesStartsAt: null,
  salesEndsAt: null,
});

describe('listed-only events (Postgres, ADR-098)', () => {
  beforeAll(async () => {
    await migrate(db, { migrationsFolder: './drizzle' });
  });

  afterAll(async () => {
    // Ticket types and listed rows go with their event (ON DELETE CASCADE).
    if (ids.length > 0) await db.delete(schema.events).where(inArray(schema.events.id, ids));
    await queryClient.end();
  });

  it('the database refuses a ticket link that is not https', async () => {
    for (const bad of ['http://quicket.com.bd/e/1', 'javascript:alert(1)', 'https://', '']) {
      await expect(
        eventsRepository.insert({
          slug: `listing-${randomUUID()}`,
          title: 'Bad link',
          startsAt,
          externalTicketUrl: bad,
        }),
      ).rejects.toThrow();
    }
  });

  it('a listed event refuses a ticket type for sale; a normal one takes it', async () => {
    const listed = await draft(QUICKET);
    await expect(ticketTypesRepository.insert(ticketType(listed.id))).rejects.toBeInstanceOf(
      EventIsListedError,
    );
    const selling = await draft();
    await expect(ticketTypesRepository.insert(ticketType(selling.id))).resolves.toMatchObject({
      eventId: selling.id,
    });
  });

  it('listed rows belong to listed events only, in order, and move by swapping', async () => {
    const selling = await draft();
    await expect(
      listedTicketTypesRepository.insert(selling.id, { name: 'X', pricePaisa: 1, note: null }),
    ).rejects.toBeInstanceOf(EventNotListedError);

    const listed = await draft(QUICKET);
    const add = (name: string, pricePaisa: number) =>
      listedTicketTypesRepository.insert(listed.id, { name, pricePaisa, note: null });
    const standing = await add('Standing', 30_000);
    await add('Gallery', 50_000);
    const seating = await add('Seating', 70_000);
    const names = async () =>
      (await listedTicketTypesRepository.listByEvent(listed.id)).map((r) => r.name);
    expect(await names()).toEqual(['Standing', 'Gallery', 'Seating']);

    expect(await listedTicketTypesRepository.move(listed.id, seating.id, 'up')).toBe(true);
    expect(await names()).toEqual(['Standing', 'Seating', 'Gallery']);
    // Already first: nothing to swap with.
    expect(await listedTicketTypesRepository.move(listed.id, standing.id, 'up')).toBe(false);
    // Another event's id never reaches this list.
    expect(await listedTicketTypesRepository.delete(selling.id, standing.id)).toBe(false);
    expect(
      await listedTicketTypesRepository.update(selling.id, standing.id, {
        name: 'Hijacked',
        pricePaisa: 1,
        note: null,
      }),
    ).toBeNull();
    expect(await listedTicketTypesRepository.move(selling.id, seating.id, 'down')).toBe(false);
    expect(await names()).toEqual(['Standing', 'Seating', 'Gallery']);
    expect(await listedTicketTypesRepository.delete(listed.id, standing.id)).toBe(true);
    expect(await names()).toEqual(['Seating', 'Gallery']);
  });

  it('a refused listing change leaves the row exactly as it was', async () => {
    const selling = await draft();
    await ticketTypesRepository.insert(ticketType(selling.id));
    const err = await events
      .updateEvent(selling.id, { title: 'Changed', startsAt, externalTicketUrl: QUICKET })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EventListingChangeError);
    const [row] = await db.select().from(schema.events).where(eq(schema.events.id, selling.id));
    expect(row).toMatchObject({ title: 'Listing test', externalTicketUrl: null });
  });

  it('listing a draft and adding a ticket type at the same moment never both succeed', async () => {
    for (let i = 0; i < 25; i++) {
      const event = await draft();
      await Promise.allSettled([
        events.updateEvent(event.id, {
          title: 'Listing test',
          slug: event.slug,
          startsAt,
          externalTicketUrl: QUICKET,
        }),
        ticketTypesRepository.insert(ticketType(event.id)),
      ]);
      const [row] = await db.select().from(schema.events).where(eq(schema.events.id, event.id));
      const types = await ticketTypesRepository.listByEvent(event.id);
      // Exactly one of the two may have won.
      expect(row?.externalTicketUrl !== null && types.length > 0).toBe(false);
      expect(row?.externalTicketUrl !== null || types.length > 0).toBe(true);
    }
  });
});
