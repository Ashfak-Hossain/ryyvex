import { isListed } from '@/server/lib/event-listing';
import { ticketTypeSaleState } from '@/server/lib/ticket-type-sale-state';

/**
 * What the public event page is allowed to do right now (design A2). One pure
 * function decides the header block, the CTA and whether quantities are
 * shown, so the six page states can never disagree with each other.
 *
 * Precedence: past → listed → closed → not_open → sold_out → closing_soon → open.
 *
 * `listed` (ADR-098): tickets are sold elsewhere. It is never a selling
 * phase, so createOrder refuses it like a closed event; a past listed event
 * is plain `past`, like any other.
 */
export type EventPhase =
  'not_open' | 'open' | 'closing_soon' | 'sold_out' | 'closed' | 'past' | 'listed';

/** Under this many hours to close, the countdown moves to the top of the page. */
export const CLOSING_SOON_HOURS = 48;

export interface EventPhaseInput {
  event: {
    startsAt: Date;
    registrationOpensAt: Date | null;
    registrationClosesAt: Date | null;
    /** Set on a listed-only event (ADR-098). */
    /** ADR-098. Required: a missing field must never mean "sells here". */
    externalTicketUrl: string | null;
  };
  /** Sum of (total − sold − reserved) across ticket types. */
  availableTotal: number;
  now: Date;
}

export function eventPhase({ event, availableTotal, now }: EventPhaseInput): EventPhase {
  const t = now.getTime();
  if (event.startsAt.getTime() <= t) return 'past';
  if (isListed(event)) return 'listed';
  // A missing bound is treated as "not yet configured" → not open. Publishing
  // requires both, so a published event always has them.
  if (!event.registrationOpensAt || !event.registrationClosesAt) return 'not_open';
  if (event.registrationClosesAt.getTime() <= t) return 'closed';
  if (event.registrationOpensAt.getTime() > t) return 'not_open';
  if (availableTotal <= 0) return 'sold_out';
  const hoursLeft = (event.registrationClosesAt.getTime() - t) / 3_600_000;
  if (hoursLeft < CLOSING_SOON_HOURS) return 'closing_soon';
  return 'open';
}

/**
 * P7: what the event page's "Starts in" clock counts down to. Every
 * upcoming event gets one, whatever its sale phase (selling, sold out,
 * closed, or listed on another site): the show starting is news to all of
 * them. Null once it has started, and never a target behind `now`, which
 * would count up from zero.
 */
export function startCountdownTarget({
  phase,
  startsAt,
  now,
}: {
  phase: EventPhase;
  startsAt: Date;
  now: Date;
}): Date | null {
  if (phase === 'past') return null;
  return startsAt.getTime() > now.getTime() ? startsAt : null;
}

/** Availability wording for one ticket row (A2). */
export type TicketAvailability =
  | { kind: 'left'; count: number }
  | { kind: 'sold_out' }
  | { kind: 'closed' }
  | { kind: 'not_started' };

export function ticketAvailability(
  type: {
    quantityTotal: number;
    quantitySold: number;
    quantityReserved: number;
    salesStartsAt: Date | null;
    salesEndsAt: Date | null;
  },
  now: Date,
): TicketAvailability {
  switch (ticketTypeSaleState(type, now)) {
    case 'sold_out':
      return { kind: 'sold_out' };
    case 'window_ended':
      return { kind: 'closed' };
    case 'opens_later':
      return { kind: 'not_started' };
    default:
      return {
        kind: 'left',
        count: type.quantityTotal - type.quantitySold - type.quantityReserved,
      };
  }
}
