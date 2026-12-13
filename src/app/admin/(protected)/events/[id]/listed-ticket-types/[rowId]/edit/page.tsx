import { notFound } from 'next/navigation';
import { z } from 'zod';
import { eventsService, listedTicketTypesService } from '@/server/container';
import { EventNotFoundError, ListedTicketTypeNotFoundError } from '@/server/lib/errors';
import { ticketSiteHost } from '@/server/lib/event-listing';
import { paisaToTaka } from '@/server/lib/money';
import { PageHeader } from '@/components/page-header';
import { editorPath } from '../../../editor-path';
import { deleteListedTicketTypeAction, updateListedTicketTypeAction } from '../../actions';
import {
  ListedTicketTypeForm,
  type ListedTicketTypeFormValues,
} from '../../listed-ticket-type-form';
import { DeleteListedTicketTypeButton } from './delete-button';

interface Props {
  params: Promise<{ id: string; rowId: string }>;
}

// ADR-098: edit or delete a listed-only event's ticket type.
export default async function EditListedTicketTypePage({ params }: Props) {
  const { id: eventId, rowId } = await params;
  if (!z.uuid().safeParse(eventId).success || !z.uuid().safeParse(rowId).success) notFound();

  let row;
  let event;
  try {
    [row, event] = await Promise.all([
      listedTicketTypesService.getListedTicketType(rowId),
      eventsService.getEvent(eventId),
    ]);
  } catch (err: unknown) {
    if (err instanceof ListedTicketTypeNotFoundError || err instanceof EventNotFoundError) {
      notFound();
    }
    throw err;
  }
  // A row is only reachable under its own event's URL.
  if (row.eventId !== eventId) notFound();

  const defaultValues: ListedTicketTypeFormValues = {
    name: row.name,
    priceTaka: paisaToTaka(row.pricePaisa).toFixed(2),
    note: row.note ?? '',
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Edit ticket type" subtitle={`${row.name} · ${event.title}`} />
      <ListedTicketTypeForm
        key={row.updatedAt.toISOString()}
        action={updateListedTicketTypeAction.bind(null, eventId, row.id)}
        defaultValues={defaultValues}
        submitLabel="Save changes"
        cancelHref={editorPath(eventId, 'ticket-types')}
        site={event.externalTicketUrl ? ticketSiteHost(event.externalTicketUrl) : 'the other site'}
      />
      <DeleteListedTicketTypeButton
        action={deleteListedTicketTypeAction.bind(null, eventId, row.id)}
      />
    </div>
  );
}
