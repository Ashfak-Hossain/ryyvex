import { useTranslations } from 'next-intl';
import type { PublicSponsor } from '@/server/services/sponsors.service';
import { SponsorTile } from '@/components/public/sponsors/sponsor-tile';
import { cn } from '@/lib/utils';
import { SectionCard } from './section-card';

/**
 * Partners get fewer, larger tiles; supporters more, smaller ones. Narrower
 * than "Supported by" because the card sits in the main column, beside the
 * ticket panel.
 */
const GROUPS = [
  { level: 'partner', heading: 'partners', grid: 'grid-cols-2 sm:grid-cols-3' },
  { level: 'supporter', heading: 'supporters', grid: 'grid-cols-3 sm:grid-cols-4' },
] as const;

/**
 * ADR-101: the event page's Sponsors card, from the event's own links
 * (`event_sponsors`), never the site-wide list. Props only: the page passes
 * the active ones, the presenter already left out. With none, nothing
 * renders, like every other section card. A site-wide presenting partner
 * linked here is drawn as a partner: the wide presenting card is the home
 * page's, and this event already names its own presenter in the title band.
 */
export function EventSponsors({ sponsors }: { sponsors: PublicSponsor[] }) {
  const t = useTranslations('sponsors');
  if (sponsors.length === 0) return null;
  const asTile = sponsors.map((s) =>
    s.level === 'presenting' ? { ...s, level: 'partner' as const } : s,
  );

  return (
    <SectionCard id="sponsors-heading" title={t('eventCard')}>
      <div className="flex flex-col gap-5" data-testid="event-sponsors">
        {GROUPS.map(({ level, heading, grid }) => {
          const items = asTile.filter((s) => s.level === level);
          if (items.length === 0) return null;
          return (
            <div key={level} className="flex flex-col gap-3">
              {/* font-sans: the base layer sets every h3 in Archivo; this is an overline. */}
              <h3 className="font-sans text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t(heading)}
              </h3>
              <ul className={cn('grid gap-3', grid)}>
                {items.map((s) => (
                  <li key={s.id} className="min-w-0">
                    <SponsorTile sponsor={s} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
