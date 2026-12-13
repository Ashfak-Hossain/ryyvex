'use client';

import { useActionState } from 'react';
import { FormAlert } from '@/components/form-field';
import { Button } from '@/components/button';
import type { ListedTicketTypeFormState } from '../../actions';

// ADR-098: nothing is sold against these rows, so a delete is always allowed.
export function DeleteListedTicketTypeButton({
  action,
}: {
  action: () => Promise<ListedTicketTypeFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-6 py-4"
    >
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Delete this ticket type</span>
        <span className="text-muted-foreground">
          It disappears from the event page. Nothing changes on the ticket site.
        </span>
      </div>
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? 'Deleting…' : 'Delete ticket type'}
      </Button>
      {state.error ? (
        <div className="basis-full">
          <FormAlert>{state.error}</FormAlert>
        </div>
      ) : null}
    </form>
  );
}
