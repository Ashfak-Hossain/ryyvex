import { z } from 'zod';
import { takaToPaisa } from '@/server/lib/money';
import { TAKA_PATTERN } from '@/lib/validation/ticket-types';

/**
 * Admin form for a listed-only event's ticket type (ADR-098): a name, a
 * price and an optional note, shown on the event page only. The price is
 * typed in taka and leaves as integer paisa through money.ts like every
 * price (Invariant 1), with the same "at most two decimals" rule.
 */

export const LISTED_NOTE_MAX = 120;

export const listedTicketTypeFormSchema = z
  .object({
    name: z
      .string({ error: 'Name is required' })
      .trim()
      .min(1, { error: 'Name is required' })
      .max(120, { error: 'Name must be at most 120 characters' }),
    priceTaka: z
      .string({ error: 'Price is required' })
      .trim()
      .regex(TAKA_PATTERN, {
        error: 'Enter a price in taka with at most 2 decimals, e.g. 300 or 799.50',
      })
      .transform((v) => takaToPaisa(Number(v))),
    note: z
      .string()
      .trim()
      .max(LISTED_NOTE_MAX, { error: `Note must be at most ${LISTED_NOTE_MAX} characters` })
      .transform((v) => (v === '' ? undefined : v))
      .optional(),
  })
  .transform(({ priceTaka, ...rest }) => ({ ...rest, pricePaisa: priceTaka }));

export type ListedTicketTypeFormInput = z.infer<typeof listedTicketTypeFormSchema>;

/**
 * The ids and direction an action is bound with. They come back from the
 * browser like any input, so they are parsed too: a bad one is "not found".
 */
export const listedRowRefSchema = z.object({
  eventId: z.uuid(),
  rowId: z.uuid(),
});

export const moveDirectionSchema = z.enum(['up', 'down']);
