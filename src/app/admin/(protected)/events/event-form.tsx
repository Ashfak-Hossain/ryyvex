'use client';

import { useActionState, useState } from 'react';
import { Field, FormAlert, FormSuccess } from '@/components/form-field';
import { Button } from '@/components/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { RichTextEditor } from '@/components/rich-text-editor';
import { Input } from '@/components/ui/input';
import type { EventFormState } from './actions';

export interface EventFormValues {
  title: string;
  slug: string;
  description: string;
  venue: string;
  venueHidden: boolean;
  hideAvailability: boolean;
  venueArea: string;
  startsAt: string;
  endsAt: string;
  registrationOpensAt: string;
  registrationClosesAt: string;
  /** '' is "None". */
  presentingSponsorId: string;
  /** ADR-101: the ticked sponsors for the event page's Sponsors card. */
  sponsorIds: string[];
  /** ADR-098: "Tickets sold elsewhere" — a listed-only event. */
  ticketsElsewhere: boolean;
  externalTicketUrl: string;
}

/**
 * A sponsor the "Presenting sponsor" select and the Sponsors ticks offer —
 * hidden ones included, marked.
 */
export interface PresentingSponsorOption {
  id: string;
  name: string;
  active: boolean;
  /** ADR-101: 'event' sponsors show nowhere until an event picks them. */
  scope: 'site' | 'event';
}

const empty: EventFormValues = {
  title: '',
  slug: '',
  description: '',
  venue: '',
  venueHidden: false,
  hideAvailability: false,
  venueArea: '',
  startsAt: '',
  endsAt: '',
  registrationOpensAt: '',
  registrationClosesAt: '',
  presentingSponsorId: '',
  sponsorIds: [],
  ticketsElsewhere: false,
  externalTicketUrl: '',
};

interface Props {
  action: (prev: EventFormState, formData: FormData) => Promise<EventFormState>;
  defaultValues?: EventFormValues;
  /** Every sponsor, in the B15 list's order. */
  sponsors: PresentingSponsorOption[];
  submitLabel: string;
  saved?: boolean;
  /** Shown under the slug field once the event exists. */
  publicUrl?: string;
  /**
   * ADR-098: "Tickets sold elsewhere" can change only on a draft. Set when
   * the event is published or archived; the link itself stays editable.
   */
  listingLocked?: boolean;
}

// B5 Details tab. Presentation only; all logic lives in ./actions.ts.
export function EventForm({
  action,
  defaultValues = empty,
  sponsors,
  submitLabel,
  saved,
  publicUrl,
  listingLocked = false,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // After an action React resets uncontrolled inputs to their defaultValue;
  // seeding from the last submission keeps the organizer's input on error.
  const values = state.values ?? defaultValues;
  const sponsorError = state.field === 'presentingSponsorId' ? state.error : null;
  const linksError = state.field === 'sponsorIds' ? state.error : null;
  const ticked = new Set(values.sponsorIds);
  // Followed live, so the presenter's tick is disabled as soon as it is
  // chosen: the card leaves the presenter out (ADR-101), so a tick would do nothing.
  const [presenterId, setPresenterId] = useState(values.presentingSponsorId);
  const bannerError = state.error && !state.field ? state.error : null;

  return (
    <form action={formAction}>
      <Card className="gap-0 py-0">
        {/* group/listing: "Tickets sold elsewhere" shows the link field and
            hides what only applies to selling here, in CSS like the venue
            checkbox, so the inputs stay uncontrolled. */}
        <CardContent className="group/listing flex flex-col gap-6 px-6 py-6">
          {bannerError ? <FormAlert>{bannerError}</FormAlert> : null}
          {saved && !state.error ? <FormSuccess>Event saved</FormSuccess> : null}

          <Field label="Title" htmlFor="title">
            <Input id="title" name="title" defaultValue={values.title} required />
          </Field>

          <Field
            label="URL slug (optional — derived from the title when blank)"
            htmlFor="slug"
            hint={
              publicUrl ? (
                <>
                  Public page: <span className="font-mono text-foreground">{publicUrl}</span> —
                  changing it breaks links already shared on Facebook.
                </>
              ) : (
                'Lowercase letters, numbers and dashes. Leave blank to derive it from the title.'
              )
            }
          >
            <Input id="slug" name="slug" defaultValue={values.slug} className="font-mono" />
          </Field>

          <Field
            label={<span id="description-label">Description</span>}
            htmlFor="description"
            hint="Shown on the public event page. Headings, lists and links are kept; anything else is stripped."
          >
            <RichTextEditor
              id="description"
              name="description"
              labelledBy="description-label"
              defaultValue={values.description}
            />
          </Field>

          {/* The area field shows only while "private" is ticked — pure CSS, so
              the checkbox stays uncontrolled and survives React's form reset. */}
          <div className="group flex flex-col gap-3">
            <Field label="Venue" htmlFor="venue">
              <Input id="venue" name="venue" defaultValue={values.venue} />
            </Field>
            <label className="flex items-start gap-2.5 text-[15px]">
              <input
                type="checkbox"
                id="venueHidden"
                name="venueHidden"
                defaultChecked={values.venueHidden}
                className="mt-1 size-4 shrink-0 accent-foreground"
              />
              <span>
                Keep the venue private — only ticket holders get it (tickets email, ticket page,
                PDF).
              </span>
            </label>
            <div className="hidden pl-6.5 group-has-[#venueHidden:checked]:block">
              <Field
                label="Public area (optional)"
                htmlFor="venueArea"
                hint="Shown instead of the venue, with “Exact venue is sent with your tickets”. e.g. Tejgaon, Dhaka"
              >
                <Input id="venueArea" name="venueArea" defaultValue={values.venueArea} />
              </Field>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-[15px] group-has-[#ticketsElsewhere:checked]/listing:hidden">
            <input
              type="checkbox"
              id="hideAvailability"
              name="hideAvailability"
              defaultChecked={values.hideAvailability}
              className="mt-1 size-4 shrink-0 accent-foreground"
            />
            <span>
              Hide how many tickets are left — the public never sees a count (event page, register
              page, emails). &ldquo;Sold out&rdquo; still shows.
            </span>
          </label>

          <Field
            label="Presenting sponsor"
            htmlFor="presentingSponsorId"
            hint="Shown on the event page as “Presented by”. Hidden sponsors are not shown."
          >
            <select
              id="presentingSponsorId"
              name="presentingSponsorId"
              defaultValue={values.presentingSponsorId}
              onChange={(e) => setPresenterId(e.target.value)}
              aria-invalid={sponsorError ? true : undefined}
              aria-describedby={sponsorError ? 'presentingSponsorId-error' : undefined}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm"
            >
              <option value="">None</option>
              {sponsors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.scope === 'event' ? ' (events only)' : ''}
                  {s.active ? '' : ' (hidden)'}
                </option>
              ))}
            </select>
            {sponsorError ? (
              <p
                id="presentingSponsorId-error"
                role="alert"
                className="text-sm leading-snug font-medium text-destructive"
              >
                {sponsorError}
              </p>
            ) : null}
          </Field>

          {sponsors.length > 0 ? (
            <fieldset
              className="flex flex-col gap-2"
              aria-describedby={linksError ? 'sponsorIds-error sponsorIds-hint' : 'sponsorIds-hint'}
            >
              <legend className="mb-1 text-sm font-medium">Sponsors on this event</legend>
              <p id="sponsorIds-hint" className="text-sm leading-snug text-muted-foreground">
                Shown in the event page’s Sponsors card. The presenting sponsor is already in the
                title band, so it is left out of the card. Hidden sponsors are not shown.
              </p>
              <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2" data-testid="event-sponsor-ticks">
                {sponsors.map((s) => {
                  const isPresenter = s.id === presenterId;
                  return (
                    <li key={s.id}>
                      <label className="flex min-h-9 items-center gap-2.5 text-[15px] has-disabled:text-muted-foreground">
                        <input
                          type="checkbox"
                          name="sponsorIds"
                          value={s.id}
                          defaultChecked={ticked.has(s.id)}
                          disabled={isPresenter}
                          className="size-4 shrink-0 accent-foreground"
                        />
                        <span className="min-w-0">
                          {s.name}
                          {isPresenter ? (
                            <span className="text-muted-foreground">
                              {' '}
                              · presenting, in the title band
                            </span>
                          ) : null}
                          {s.scope === 'event' ? (
                            <span className="text-muted-foreground"> · events only</span>
                          ) : null}
                          {s.active ? null : (
                            <span className="text-muted-foreground"> (hidden)</span>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {linksError ? (
                <p
                  id="sponsorIds-error"
                  role="alert"
                  className="text-sm leading-snug font-medium text-destructive"
                >
                  {linksError}
                </p>
              ) : null}
            </fieldset>
          ) : null}

          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Starts at (Dhaka time)" htmlFor="startsAt">
              <Input
                id="startsAt"
                name="startsAt"
                type="datetime-local"
                defaultValue={values.startsAt}
                required
              />
            </Field>
            <Field label="Ends at (optional)" htmlFor="endsAt">
              <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={values.endsAt} />
            </Field>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
            <label className="flex items-start gap-2.5 text-[15px]">
              <input
                type="checkbox"
                id="ticketsElsewhere"
                // A disabled box submits nothing, so a locked one is sent by
                // the hidden input below instead.
                name={listingLocked ? undefined : 'ticketsElsewhere'}
                defaultChecked={values.ticketsElsewhere}
                disabled={listingLocked}
                aria-describedby="ticketsElsewhere-hint"
                className="mt-1 size-4 shrink-0 accent-foreground disabled:opacity-60"
              />
              <span>
                <span className="font-medium">Tickets sold elsewhere</span> — show this event and
                its prices, but sell nothing here. No registration, bKash, check-in or reports.
              </span>
            </label>
            {listingLocked && values.ticketsElsewhere ? (
              <input type="hidden" name="ticketsElsewhere" value="on" />
            ) : null}
            <p id="ticketsElsewhere-hint" className="pl-6.5 text-sm text-muted-foreground">
              {listingLocked
                ? 'Can only change while the event is a draft. Unpublish it first.'
                : 'Turn it on before adding ticket types; it refuses while the event has any.'}
            </p>
            <div className="hidden pl-6.5 group-has-[#ticketsElsewhere:checked]/listing:block">
              <Field
                label="Ticket page link"
                htmlFor="externalTicketUrl"
                hint="The full https:// address where buyers get tickets. The event page names its site: “Get tickets on quicket.com”."
              >
                <Input
                  id="externalTicketUrl"
                  name="externalTicketUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://"
                  defaultValue={values.externalTicketUrl}
                  className="font-mono"
                />
              </Field>
            </div>
          </div>

          <div className="grid gap-6 group-has-[#ticketsElsewhere:checked]/listing:hidden sm:grid-cols-2">
            <Field
              label="Registration opens (optional — default 20 days before)"
              htmlFor="registrationOpensAt"
              hint="Default: 20 days before the event."
            >
              <Input
                id="registrationOpensAt"
                name="registrationOpensAt"
                type="datetime-local"
                defaultValue={values.registrationOpensAt}
              />
            </Field>
            <Field
              label="Registration closes (optional — default 5 days before)"
              htmlFor="registrationClosesAt"
              hint="Must close before the event starts. Default: 5 days before."
            >
              <Input
                id="registrationClosesAt"
                name="registrationClosesAt"
                type="datetime-local"
                defaultValue={values.registrationClosesAt}
              />
            </Field>
          </div>

          <p className="text-xs text-muted-foreground">
            All times Dhaka · stored in UTC, rendered Asia/Dhaka.
          </p>
        </CardContent>
        <CardFooter className="border-t border-border px-6 py-4">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : submitLabel}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
