import { useLocale, useTranslations } from 'next-intl';
import type { ListedTicketTypeRecord } from '@/server/repositories/listed-ticket-types.repository';
import { Money } from '@/components/money';
import { cn } from '@/lib/utils';

/**
 * A listed-only event's ticket rows (ADR-098): the same look as A2's
 * ticket rows, with a name, an optional note and a price, but no counts,
 * windows or highlight. The tickets are sold on another site, so nothing
 * here can be chosen or bought.
 */
export function ListedTicketList({
  rows,
  site,
  compact,
}: {
  rows: readonly ListedTicketTypeRecord[];
  /** "quicket.com": named when there are no prices to show. */
  site: string;
  compact?: boolean;
}) {
  const tr = useTranslations('ticketList');
  const locale = useLocale();

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{tr('listedNone', { site })}</p>;
  }

  return (
    <ul className="flex flex-col gap-2.5" data-testid="listed-ticket-list">
      {rows.map((row) => (
        <li
          key={row.id}
          className={cn(
            'flex items-start justify-between gap-2.5 rounded-xl border border-border bg-card p-3.5',
            compact && 'items-center rounded-[10px]',
          )}
        >
          <div className="min-w-0">
            <div className={cn('font-semibold', compact ? 'text-[15px]' : 'text-base')}>
              {row.name}
            </div>
            {row.note ? (
              <div className="mt-0.5 text-[13px] text-pretty text-muted-foreground">{row.note}</div>
            ) : null}
          </div>
          <Money
            paisa={row.pricePaisa}
            locale={locale}
            className={cn(
              'shrink-0 text-right font-heading font-bold',
              compact ? 'text-[18px]' : 'text-[17px]',
            )}
          />
        </li>
      ))}
    </ul>
  );
}
