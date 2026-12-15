import { z } from 'zod';
import {
  EXTERNAL_TICKET_URL_MAX,
  isValidExternalTicketUrl,
  normalizeExternalTicketUrl,
} from '@/server/lib/event-listing';
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from '@/server/lib/slug';
import { DATETIME_LOCAL_PATTERN, fromDhakaInput } from '@/lib/time';

/**
 * Admin event form input. HTML forms submit every field as a string and an
 * untouched field as "" — so blanks are normalised to `undefined` here, and
 * cross-field date rules are checked at this boundary so the service only
 * ever sees a coherent event.
 */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? undefined : v))
    .optional();

/** A datetime-local string interpreted as Dhaka wall time → Date. */
const dhakaDateTime = z
  .string({ error: 'Enter a date and time' })
  .trim()
  .regex(DATETIME_LOCAL_PATTERN, { error: 'Enter a valid date and time' })
  .transform((v, ctx) => {
    const date = fromDhakaInput(v);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid date and time' });
      return z.NEVER;
    }
    return date;
  });

const optionalDhakaDateTime = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional()
  .pipe(dhakaDateTime.optional());

/** ADR-101: the most sponsors one event's card shows; a guard on the form's array. */
export const EVENT_SPONSORS_MAX = 24;

export const eventFormSchema = z
  .object({
    title: z
      .string({ error: 'Title is required' })
      .trim()
      .min(1, { error: 'Title is required' })
      .max(200, { error: 'Title must be at most 200 characters' }),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .transform((v) => (v === '' ? undefined : v))
      .optional()
      .pipe(
        z
          .string()
          .max(SLUG_MAX_LENGTH, {
            error: `Slug must be at most ${SLUG_MAX_LENGTH} characters`,
          })
          .regex(SLUG_PATTERN, {
            error: 'Slug may contain only lowercase letters, numbers and single dashes',
          })
          .optional(),
      ),
    // HTML from the rich-text editor (ADR-010) is ~3–5× the visible text.
    description: optionalText(50_000),
    venue: optionalText(300),
    // Checkbox: present ("on") when ticked, absent otherwise.
    venueHidden: z
      .literal('on')
      .optional()
      .transform((v) => v === 'on'),
    venueArea: optionalText(120),
    // Checkbox (ADR-055): hide "N tickets left" on every public surface.
    hideAvailability: z
      .literal('on')
      .optional()
      .transform((v) => v === 'on'),
    startsAt: dhakaDateTime,
    endsAt: optionalDhakaDateTime,
    registrationOpensAt: optionalDhakaDateTime,
    registrationClosesAt: optionalDhakaDateTime,
    // <select>: "" is the "None" option. Null, not undefined — the form is a
    // full replace, so choosing None clears the presenter.
    presentingSponsorId: z
      .string()
      .trim()
      .transform((v) => (v === '' ? undefined : v))
      .optional()
      .pipe(z.uuid({ error: 'Choose a presenting sponsor from the list' }).optional())
      .transform((v) => v ?? null),
    // ADR-101: the Sponsors card's ticks (`formData.getAll`). The full set:
    // none ticked clears them. The service drops duplicates and the presenter.
    sponsorIds: z
      .array(z.uuid({ error: 'Choose sponsors from the list' }), {
        error: 'Choose sponsors from the list',
      })
      .max(EVENT_SPONSORS_MAX, {
        error: `An event can show at most ${EVENT_SPONSORS_MAX} sponsors`,
      })
      .default([]),
    // Checkbox (ADR-098): "Tickets sold elsewhere" — a listed-only event.
    ticketsElsewhere: z
      .literal('on')
      .optional()
      .transform((v) => v === 'on'),
    externalTicketUrl: z
      .string()
      .trim()
      .transform((v) => (v === '' ? undefined : v))
      .optional(),
  })
  .superRefine((v, ctx) => {
    if (v.ticketsElsewhere) {
      if (!v.externalTicketUrl) {
        ctx.addIssue({
          code: 'custom',
          path: ['externalTicketUrl'],
          message: 'Add the link to the page where the tickets are sold',
        });
      } else if (!isValidExternalTicketUrl(v.externalTicketUrl)) {
        ctx.addIssue({
          code: 'custom',
          path: ['externalTicketUrl'],
          message: `The ticket link must be a full https:// address, at most ${EXTERNAL_TICKET_URL_MAX} characters`,
        });
      }
    }
    // Ticket holders are promised the venue; a private one must exist.
    if (v.venueHidden && !v.venue) {
      ctx.addIssue({
        code: 'custom',
        path: ['venue'],
        message: 'Add the venue to keep it private — ticket holders need it',
      });
    }
    if (v.endsAt && v.endsAt <= v.startsAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'End must be after start',
      });
    }
    // A listed-only event keeps no registration window (the service drops it).
    if (v.ticketsElsewhere) return;
    if (v.registrationOpensAt && v.registrationClosesAt) {
      if (v.registrationOpensAt >= v.registrationClosesAt) {
        ctx.addIssue({
          code: 'custom',
          path: ['registrationOpensAt'],
          message: 'Registration must open before it closes',
        });
      }
    }
    if (v.registrationClosesAt && v.registrationClosesAt > v.startsAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['registrationClosesAt'],
        message: 'Registration must close on or before the event start',
      });
    }
  })
  // The checkbox decides: unticked, any typed link is dropped, so a stale
  // value can never make an event listed by accident.
  // Stored normalised (the browser's own href), so the DB CHECK, the link and
  // the named host all see one string. superRefine has refused anything invalid.
  .transform(({ ticketsElsewhere, externalTicketUrl, ...rest }) => ({
    ...rest,
    externalTicketUrl:
      ticketsElsewhere && externalTicketUrl && isValidExternalTicketUrl(externalTicketUrl)
        ? normalizeExternalTicketUrl(externalTicketUrl)
        : null,
  }));

export type EventFormInput = z.infer<typeof eventFormSchema>;
