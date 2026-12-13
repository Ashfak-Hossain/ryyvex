import type { ListedTicketTypeRecord } from '@/server/repositories/listed-ticket-types.repository';
import { Button } from '@/components/button';
import { ButtonLink } from '@/components/button-link';
import { EmptyState } from '@/components/empty-state';
import { Money } from '@/components/money';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { moveListedTicketTypeAction } from './actions';

interface Props {
  eventId: string;
  rows: ListedTicketTypeRecord[];
  /** "quicket.com" */
  site: string;
}

/**
 * The Ticket types tab of a listed-only event (ADR-098). Name, price and
 * note in the order the page shows them; no stock, sales or comps, because
 * nothing is sold here.
 */
export function ListedTicketTypesSection({ eventId, rows, site }: Props) {
  const addHref = `/admin/events/${eventId}/listed-ticket-types/new`;

  if (rows.length === 0) {
    return (
      <section aria-labelledby="ticket-types-heading" className="flex flex-col gap-4">
        <h2 id="ticket-types-heading" className="sr-only">
          Ticket types
        </h2>
        <EmptyState
          title="Add the ticket types sold on the other site"
          description={`Tickets for this event are sold on ${site}. Add each type's name and price to show them on the event page.`}
          action={<ButtonLink href={addHref}>Add ticket type</ButtonLink>}
        />
      </section>
    );
  }

  return (
    <section aria-labelledby="ticket-types-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ticket-types-heading" className="text-xl">
          Ticket types{' '}
          <span className="text-base font-normal text-muted-foreground">· sold on {site}</span>
        </h2>
        <ButtonLink href={addHref}>Add ticket type</ButtonLink>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Note</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>
                <span className="sr-only">Order and edit</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.name}</TableCell>
                <TableCell className="text-muted-foreground">{row.note ?? '—'}</TableCell>
                <TableCell className="text-right">
                  <Money paisa={row.pricePaisa} />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <form className="inline-flex gap-1">
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      disabled={i === 0}
                      formAction={moveListedTicketTypeAction.bind(null, eventId, row.id, 'up')}
                      aria-label={`Move ${row.name} up`}
                    >
                      ↑
                    </Button>
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      disabled={i === rows.length - 1}
                      formAction={moveListedTicketTypeAction.bind(null, eventId, row.id, 'down')}
                      aria-label={`Move ${row.name} down`}
                    >
                      ↓
                    </Button>
                  </form>
                  <ButtonLink
                    variant="ghost"
                    size="sm"
                    href={`/admin/events/${eventId}/listed-ticket-types/${row.id}/edit`}
                  >
                    Edit
                  </ButtonLink>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">
        Shown on the event page in this order. Prices are for display: buyers pay on {site}.
      </p>
    </section>
  );
}
