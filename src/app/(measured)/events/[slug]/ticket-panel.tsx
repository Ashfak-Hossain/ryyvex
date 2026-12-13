import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { groupDigits } from '@/server/lib/digits';
import type { EventPhase } from '@/server/lib/event-phase';
import { MAX_TICKETS_PER_ORDER } from '@/server/lib/order-rules';
import type { ListedTicketTypeRecord } from '@/server/repositories/listed-ticket-types.repository';
import type { TicketTypeRecord } from '@/server/repositories/ticket-types.repository';
import { ListedTicketList } from './listed-ticket-list';
import { TicketList } from './ticket-list';

interface Props {
  phase: EventPhase;
  ticketTypes: TicketTypeRecord[];
  listedTicketTypes: readonly ListedTicketTypeRecord[];
  /** ADR-098: a listed-only event's ticket site; its rows can't be chosen here. */
  listing: { host: string } | null;
  now: Date;
  highlightId: string | null;
  hideCounts: boolean;
  /** The desktop panel carries the CTA; on a phone the bottom bar has it. */
  cta?: ReactNode;
}

/**
 * V1b ticket panel: the prices, and on desktop the one action. One ticket
 * type per order (review fix 1) is chosen on the register page, which
 * already allows exactly one; the panel shows the types and never offers a
 * stepper per type. Prices come from the server's rows (Invariant 5).
 */
export function TicketPanel({
  phase,
  ticketTypes,
  listedTicketTypes,
  listing,
  now,
  highlightId,
  hideCounts,
  cta,
}: Props) {
  const t = useTranslations('event');
  const locale = useLocale();
  // Rendered twice (phone inline, desktop sticky; one is display:none), so
  // each copy has its own ids: `tickets` on the phone, `tickets-side` beside.
  const id = cta ? 'tickets-side' : 'tickets';

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="flex scroll-mt-24 flex-col gap-4 rounded-[20px] border border-border bg-card p-5 shadow-md lg:p-6 lg:shadow-lg"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`${id}-heading`} className="font-heading text-[20px] font-bold lg:text-[22px]">
          {phase === 'not_open' ? t('prices') : t('tickets')}
        </h2>
        {listing ? null : (
          <span className="text-[13px] text-muted-foreground">
            {t('perOrder', { max: groupDigits(MAX_TICKETS_PER_ORDER, locale) })}
          </span>
        )}
      </div>
      {listing ? (
        <ListedTicketList rows={listedTicketTypes} site={listing.host} compact />
      ) : (
        <TicketList
          ticketTypes={ticketTypes}
          phase={phase}
          now={now}
          compact
          highlightId={highlightId}
          hideCounts={hideCounts}
        />
      )}
      {cta ? <div className="flex flex-col gap-2">{cta}</div> : null}
      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-border pt-3 text-center text-[12px] text-muted-foreground">
        {listing ? (
          <span>{t('soldOn', { site: listing.host })}</span>
        ) : (
          <>
            <span>{t('namedTickets')}</span>
            <span>{t('bkash')}</span>
            <span>{t('checkedByTeam')}</span>
          </>
        )}
      </p>
    </section>
  );
}
