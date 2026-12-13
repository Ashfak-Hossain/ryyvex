import { notFound } from 'next/navigation';
import { z } from 'zod';
import { eventsService } from '@/server/container';
import { EventNotFoundError } from '@/server/lib/errors';
import { ticketSiteHost } from '@/server/lib/event-listing';
import { PageHeader } from '@/components/page-header';
import { editorPath } from '../../editor-path';
import { createListedTicketTypeAction } from '../actions';
import { ListedTicketTypeForm } from '../listed-ticket-type-form';

interface Props {
  params: Promise<{ id: string }>;
}

// ADR-098: add a listed-only event's ticket type (display only).
export default async function NewListedTicketTypePage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  let event;
  try {
    event = await eventsService.getEvent(id);
  } catch (err: unknown) {
    if (err instanceof EventNotFoundError) notFound();
    throw err;
  }
  // Only a listed-only event has these; any other sells its own ticket types.
  if (!event.externalTicketUrl) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="New ticket type" subtitle={event.title} />
      <ListedTicketTypeForm
        action={createListedTicketTypeAction.bind(null, event.id)}
        submitLabel="Add ticket type"
        cancelHref={editorPath(event.id, 'ticket-types')}
        site={ticketSiteHost(event.externalTicketUrl)}
      />
    </div>
  );
}
