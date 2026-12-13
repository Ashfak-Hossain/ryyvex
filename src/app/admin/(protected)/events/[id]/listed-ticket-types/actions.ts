'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { listedTicketTypesService } from '@/server/container';
import {
  EventNotFoundError,
  EventNotListedError,
  ListedTicketTypeNotFoundError,
} from '@/server/lib/errors';
import {
  listedRowRefSchema,
  listedTicketTypeFormSchema,
  moveDirectionSchema,
} from '@/lib/validation/listed-ticket-types';
import { requireAdmin } from '@/lib/session';
import { editorPath } from '../editor-path';
import type { ListedTicketTypeFormValues } from './listed-ticket-type-form';

/**
 * ADR-098: a listed-only event's ticket types — display rows, never sold.
 * Thin: Zod parse → service → map known errors / redirect.
 */

export interface ListedTicketTypeFormState {
  error?: string;
  values?: ListedTicketTypeFormValues;
}

const tabPath = (eventId: string) => editorPath(eventId, 'ticket-types');
const NOT_FOUND = 'This ticket type no longer exists';

function submittedValues(formData: FormData): ListedTicketTypeFormValues {
  const str = (key: keyof ListedTicketTypeFormValues) => {
    const v = formData.get(key);
    return typeof v === 'string' ? v : '';
  };
  return { name: str('name'), priceTaka: str('priceTaka'), note: str('note') };
}

export async function createListedTicketTypeAction(
  eventId: string,
  _prev: ListedTicketTypeFormState,
  formData: FormData,
): Promise<ListedTicketTypeFormState> {
  await requireAdmin();
  const values = submittedValues(formData);
  const parsed = listedTicketTypeFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input', values };

  try {
    await listedTicketTypesService.create(eventId, parsed.data);
  } catch (err: unknown) {
    return { error: toMessage(err), values };
  }
  revalidatePath(tabPath(eventId));
  redirect(tabPath(eventId));
}

export async function updateListedTicketTypeAction(
  eventId: string,
  rowId: string,
  _prev: ListedTicketTypeFormState,
  formData: FormData,
): Promise<ListedTicketTypeFormState> {
  await requireAdmin();
  const values = submittedValues(formData);
  const ref = listedRowRefSchema.safeParse({ eventId, rowId });
  if (!ref.success) return { error: NOT_FOUND, values };
  const parsed = listedTicketTypeFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input', values };

  try {
    await listedTicketTypesService.update(ref.data.eventId, ref.data.rowId, parsed.data);
  } catch (err: unknown) {
    return { error: toMessage(err), values };
  }
  revalidatePath(tabPath(eventId));
  redirect(tabPath(eventId));
}

export async function deleteListedTicketTypeAction(
  eventId: string,
  rowId: string,
): Promise<ListedTicketTypeFormState> {
  await requireAdmin();
  const ref = listedRowRefSchema.safeParse({ eventId, rowId });
  if (!ref.success) return { error: NOT_FOUND };
  try {
    await listedTicketTypesService.delete(ref.data.eventId, ref.data.rowId);
  } catch (err: unknown) {
    return { error: toMessage(err) };
  }
  revalidatePath(tabPath(eventId));
  redirect(tabPath(eventId));
}

/** Up/down on the tab. A row that has gone is simply not moved. */
export async function moveListedTicketTypeAction(
  eventId: string,
  rowId: string,
  direction: 'up' | 'down',
): Promise<void> {
  await requireAdmin();
  const ref = listedRowRefSchema.safeParse({ eventId, rowId });
  const dir = moveDirectionSchema.safeParse(direction);
  if (!ref.success || !dir.success) return;
  try {
    await listedTicketTypesService.move(ref.data.eventId, ref.data.rowId, dir.data);
  } catch (err: unknown) {
    if (!(err instanceof ListedTicketTypeNotFoundError)) throw err;
  }
  revalidatePath(tabPath(eventId));
}

function toMessage(err: unknown): string {
  if (err instanceof EventNotListedError) {
    return 'This event sells its own tickets here. Add ticket types for sale instead.';
  }
  if (err instanceof ListedTicketTypeNotFoundError) return NOT_FOUND;
  if (err instanceof EventNotFoundError) return 'This event no longer exists';
  // Infrastructure failure — never disguise it as a form problem.
  console.error('listed-ticket-types action: unexpected error', err);
  return 'Could not save the ticket type. Please try again.';
}
