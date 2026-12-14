import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { localisedPath } from '@/i18n/locales';
import { groupDigits } from '@/server/lib/digits';
import { eventsService } from '@/server/container';
import { REGISTRATION_OPENS_DAYS_BEFORE } from '@/server/lib/registration-window';
import { ButtonLink } from '@/components/button-link';
import { EmptyState } from '@/components/empty-state';
import { EventCard } from '@/components/public/event-card';
import { siteUrl } from '@/lib/env.public';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('events'), getLocale()]);
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: `${siteUrl()}${localisedPath('/events', locale)}` },
  };
}

// Reads the database on every request: a show appears the moment it is
// published and its chip follows the sale phase.
export const dynamic = 'force-dynamic';

/**
 * /events (V1c, ADR-100): the header's "Events" link lands here. A night
 * title band with the brand's glow, then the home page's event cards in a
 * grid (one column on a phone, two from md, three from lg) — the full list
 * the home page's "Also upcoming" strip is capped from.
 */
export default async function UpcomingEventsPage() {
  const now = new Date();
  const [events, t, locale] = await Promise.all([
    eventsService.getUpcomingPage(),
    getTranslations('events'),
    getLocale(),
  ]);
  // A lone card lies on its side on desktop, as on the home page.
  const wide = events.length === 1;

  return (
    <main className="flex flex-1 flex-col">
      {/* Title band: night with the brand's violet glow (no event, so no event colour). */}
      <section className="brand-band text-foreground">
        <div className="mx-auto flex w-full max-w-360 flex-col gap-3 px-4 py-10 lg:gap-4 lg:px-16 lg:py-16">
          <p className="text-[13px] font-semibold tracking-[0.14em] text-accent-ink uppercase">
            {t('eyebrow')}
          </p>
          <h1 className="hero-rise font-heading text-[40px] leading-[1.02] font-extrabold tracking-[-0.025em] lg:text-[60px]">
            {t('title')}
          </h1>
          <p className="max-w-130 text-[15px] leading-relaxed text-soft lg:text-[17px]">
            {t('lead')}
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-360 px-4 py-8 lg:px-16 lg:py-16">
        {events.length > 0 ? (
          <ul
            data-testid="upcoming-events"
            className={cn('grid grid-cols-1 gap-6', !wide && 'md:grid-cols-2 lg:grid-cols-3')}
          >
            {events.map((item) => (
              <li key={item.event.id} className="reveal min-w-0">
                <EventCard
                  item={item}
                  now={now}
                  variant={wide ? 'wide' : 'default'}
                  headingLevel={2}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon="♪"
            title={t('emptyTitle')}
            description={t('emptyBody', {
              days: groupDigits(REGISTRATION_OPENS_DAYS_BEFORE, locale),
            })}
            action={
              <ButtonLink href={localisedPath('/archive', locale)} variant="secondary">
                {t('seePast')}
              </ButtonLink>
            }
          />
        )}
      </div>
    </main>
  );
}
