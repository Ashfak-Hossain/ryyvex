import { ListedTicketTypeNotFoundError } from '@/server/lib/errors';
import type {
  ListedTicketTypeRecord,
  ListedTicketTypesRepository,
} from '@/server/repositories/listed-ticket-types.repository';

/**
 * The prices a listed-only event shows (ADR-098). Tickets for such an event
 * are sold elsewhere, so these rows are display data: a name, a price in
 * paisa converted at the form boundary by money.ts, and an optional note.
 * They never become an order, a hold, a promo target or a ticket; that is
 * why they live apart from `ticket_types` and this service apart from
 * ticket-types.service.
 */

export interface ListedTicketTypeInput {
  name: string;
  /** Integer paisa (Invariant 1). Shown only, never charged. */
  pricePaisa: number;
  note?: string;
}

export function createListedTicketTypesService(repo: ListedTicketTypesRepository) {
  async function get(id: string): Promise<ListedTicketTypeRecord> {
    const row = await repo.findById(id);
    if (!row) throw new ListedTicketTypeNotFoundError(id);
    return row;
  }

  return {
    listForEvent(eventId: string): Promise<ListedTicketTypeRecord[]> {
      return repo.listByEvent(eventId);
    },

    getListedTicketType: get,

    /**
     * Appended at the end of the event's list.
     * @throws EventNotFoundError, EventNotListedError (from the repository)
     */
    create(eventId: string, input: ListedTicketTypeInput): Promise<ListedTicketTypeRecord> {
      return repo.insert(eventId, fields(input));
    },

    /** @throws ListedTicketTypeNotFoundError when the event has no such row */
    async update(
      eventId: string,
      id: string,
      input: ListedTicketTypeInput,
    ): Promise<ListedTicketTypeRecord> {
      const updated = await repo.update(eventId, id, fields(input));
      if (!updated) throw new ListedTicketTypeNotFoundError(id);
      return updated;
    },

    /** Nothing references these rows, so a delete is always allowed. @throws ListedTicketTypeNotFoundError */
    async delete(eventId: string, id: string): Promise<void> {
      if (!(await repo.delete(eventId, id))) throw new ListedTicketTypeNotFoundError(id);
    },

    /** Moving the first row up (or the last down) is a no-op, not an error. @throws ListedTicketTypeNotFoundError */
    async move(eventId: string, id: string, direction: 'up' | 'down'): Promise<void> {
      const row = await get(id);
      if (row.eventId !== eventId) throw new ListedTicketTypeNotFoundError(id);
      await repo.move(eventId, id, direction);
    },
  };
}

function fields(input: ListedTicketTypeInput) {
  const note = input.note?.trim();
  return { name: input.name.trim(), pricePaisa: input.pricePaisa, note: note ? note : null };
}

export type ListedTicketTypesService = ReturnType<typeof createListedTicketTypesService>;
