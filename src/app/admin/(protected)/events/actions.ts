'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { eventsService } from '@/server/container';
import {
  EventListingChangeError,
  EventNotFoundError,
  EventSlugTakenError,
  SponsorNotFoundError,
} from '@/server/lib/errors';
import { EVENT_SPONSORS_MAX, eventFormSchema } from '@/lib/validation/events';
import type { EventFormValues } from './event-form';
import { requireAdmin } from '@/lib/session';

/** The fields whose error shows beside them; every other error is the banner. */
export type EventFormField = 'presentingSponsorId' | 'sponsorIds';

/**
 * FormData → the schema's input. `Object.fromEntries` keeps only the last
 * value of a repeated name, so the sponsor ticks are read with `getAll`.
 */
function formInput(formData: FormData): Record<string, unknown> {
  return { ...Object.fromEntries(formData), sponsorIds: formData.getAll('sponsorIds') };
}

export interface EventFormState {
  error?: string;
  field?: EventFormField;
  /** What was submitted — React resets uncontrolled fields after an action, so
   *  the form re-seeds from these instead of wiping the organizer's input. */
  values?: EventFormValues;
}

const isUuid = (v: unknown): v is string => z.uuid().safeParse(v).success;

/**
 * The ticks to re-seed the form with. Only ids, and no more than the form
 * allows: anything else is client input the page has no tick for, so it is
 * never echoed back.
 */
function echoedSponsorIds(formData: FormData): string[] {
  return formData.getAll('sponsorIds').filter(isUuid).slice(0, EVENT_SPONSORS_MAX);
}

function submittedValues(formData: FormData): EventFormValues {
  const str = (key: keyof EventFormValues) => {
    const v = formData.get(key);
    return typeof v === 'string' ? v : '';
  };
  return {
    title: str('title'),
    slug: str('slug'),
    description: str('description'),
    venue: str('venue'),
    venueHidden: formData.get('venueHidden') === 'on',
    hideAvailability: formData.get('hideAvailability') === 'on',
    venueArea: str('venueArea'),
    startsAt: str('startsAt'),
    endsAt: str('endsAt'),
    registrationOpensAt: str('registrationOpensAt'),
    registrationClosesAt: str('registrationClosesAt'),
    presentingSponsorId: str('presentingSponsorId'),
    sponsorIds: echoedSponsorIds(formData),
    ticketsElsewhere: formData.get('ticketsElsewhere') === 'on',
    externalTicketUrl: str('externalTicketUrl'),
  };
}

function invalid(error: z.ZodError, values: EventFormValues): EventFormState {
  const issue = error.issues[0];
  const path = issue?.path[0];
  return {
    error: issue?.message ?? 'Invalid input',
    field: path === 'presentingSponsorId' || path === 'sponsorIds' ? path : undefined,
    values,
  };
}

function failed(err: unknown, values: EventFormValues): EventFormState {
  // A sponsor was deleted while the form was open (the FK refused it).
  if (err instanceof SponsorNotFoundError) {
    if (err.sponsorId === values.presentingSponsorId) {
      return {
        error: 'That sponsor has been deleted. Choose another, or None.',
        field: 'presentingSponsorId',
        values,
      };
    }
    return {
      error: 'One of the ticked sponsors has been deleted. Reload the page and tick them again.',
      field: 'sponsorIds',
      values,
    };
  }
  return { error: toMessage(err), values };
}

/** Thin: Zod parse → service → map known errors / redirect. */
export async function createEventAction(
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  await requireAdmin();
  const values = submittedValues(formData);
  const parsed = eventFormSchema.safeParse(formInput(formData));
  if (!parsed.success) return invalid(parsed.error, values);

  let id: string;
  try {
    id = (await eventsService.createEvent(parsed.data)).id;
  } catch (err: unknown) {
    return failed(err, values);
  }

  revalidatePath('/admin/events');
  redirect(`/admin/events/${id}/edit`);
}

export async function updateEventAction(
  id: string,
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  await requireAdmin();
  const values = submittedValues(formData);
  const parsed = eventFormSchema.safeParse(formInput(formData));
  if (!parsed.success) return invalid(parsed.error, values);

  try {
    await eventsService.updateEvent(id, parsed.data);
  } catch (err: unknown) {
    return failed(err, values);
  }

  revalidatePath('/admin/events');
  redirect(`/admin/events/${id}/edit?saved=1`);
}

function toMessage(err: unknown): string {
  if (err instanceof EventSlugTakenError) return 'That URL slug is already in use';
  if (err instanceof EventNotFoundError) return 'This event no longer exists';
  if (err instanceof EventListingChangeError) {
    // ADR-098: the switch moves only on a draft with no ticket types of the other kind.
    switch (err.reason) {
      case 'not_draft':
        return '“Tickets sold elsewhere” can only change while the event is a draft. Unpublish it first.';
      case 'has_ticket_types':
        return 'This event has ticket types for sale here. Delete them before choosing “Tickets sold elsewhere”.';
      case 'has_listed_ticket_types':
        return 'This event lists prices for tickets sold elsewhere. Delete them before selling tickets here.';
    }
  }
  // Infrastructure failure — never disguise it as a form problem.
  console.error('events action: unexpected error', err);
  return 'Could not save the event. Please try again.';
}
