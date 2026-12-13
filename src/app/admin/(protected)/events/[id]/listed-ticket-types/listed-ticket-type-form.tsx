'use client';

import { useActionState } from 'react';
import { ButtonLink } from '@/components/button-link';
import { Field, FormAlert } from '@/components/form-field';
import { Button } from '@/components/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { ListedTicketTypeFormState } from './actions';

export interface ListedTicketTypeFormValues {
  name: string;
  priceTaka: string;
  note: string;
}

const empty: ListedTicketTypeFormValues = { name: '', priceTaka: '', note: '' };

interface Props {
  action: (
    prev: ListedTicketTypeFormState,
    formData: FormData,
  ) => Promise<ListedTicketTypeFormState>;
  defaultValues?: ListedTicketTypeFormValues;
  submitLabel: string;
  cancelHref: string;
  /** "quicket.com", for the hint. */
  site: string;
}

// ADR-098: a listed-only event's ticket type. No quantity or sales window:
// the other site sells it; this only shows the price.
export function ListedTicketTypeForm({
  action,
  defaultValues = empty,
  submitLabel,
  cancelHref,
  site,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? defaultValues;

  return (
    <form action={formAction}>
      <Card className="gap-0 py-0">
        <CardContent className="flex flex-col gap-6 px-6 py-6">
          {state.error ? <FormAlert>{state.error}</FormAlert> : null}
          <p className="text-sm text-muted-foreground">
            Shown on the event page only. Tickets are sold on {site}: copy the name and price from
            there.
          </p>

          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Name" htmlFor="name" hint="e.g. Standing, Gallery, Seating">
              <Input id="name" name="name" defaultValue={values.name} required />
            </Field>
            <Field label="Price (৳, e.g. 300)" htmlFor="priceTaka">
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                  ৳
                </span>
                <Input
                  id="priceTaka"
                  name="priceTaka"
                  inputMode="decimal"
                  defaultValue={values.priceTaka}
                  required
                  className="pl-7 tabular"
                />
              </div>
            </Field>
          </div>

          <Field
            label="Note (optional)"
            htmlFor="note"
            hint="One short line under the name, e.g. Front three rows."
          >
            <Input id="note" name="note" defaultValue={values.note} />
          </Field>
        </CardContent>
        <CardFooter className="justify-between border-t border-border px-6 py-4">
          <ButtonLink variant="ghost" href={cancelHref}>
            Cancel
          </ButtonLink>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : submitLabel}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
