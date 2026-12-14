import type { ReactNode } from 'react';

/**
 * The ticket stub under the home hero's poster (ADR-100, the V0 canvas):
 * the price on the left of a dashed tear line, the sale phase on the right.
 * The price is the server's own label (`heroCopy.priceLabel`, computed from
 * the event's ticket types); with no price to show, only the phase remains.
 * The edges are the event's colour (`.ticket-stub` in globals.css); the
 * words keep the site's colours.
 */
export function TicketStub({ priceLabel, phase }: { priceLabel: string | null; phase: ReactNode }) {
  return (
    <div
      data-testid="ticket-stub"
      className="ticket-stub mx-auto flex w-fit max-w-full items-stretch rounded-xl bg-surface text-sm"
    >
      {priceLabel ? (
        <p className="ticket-stub-price relative flex items-center px-4 py-2.5 font-heading text-base font-bold text-foreground tabular lg:px-5 lg:text-lg">
          {priceLabel}
        </p>
      ) : null}
      <div className="flex items-center px-3 py-2.5 lg:px-4">{phase}</div>
    </div>
  );
}
