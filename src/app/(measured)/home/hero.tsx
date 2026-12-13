import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import Link from '@/i18n/link';
import { heroCopy } from '@/server/lib/hero-copy';
import { publicVenue } from '@/server/lib/venue';
import type { HomeEvent } from '@/server/services/events.service';
import { PhaseChip } from '@/components/public/phase-chip';
import { formatDhakaLong } from '@/lib/time';
import { Countdown } from '@/components/public/countdown';
import { BAND_COVER_SIZES, CoverPlaceholder, bandCover } from './cover-placeholder';
import { LockIcon } from './icons';

/** Buttons on the night band: 52px; on phones the first one stretches (N7 btnFlex). */
const bandButton =
  'inline-flex h-13 items-center justify-center rounded-[8px] text-base font-semibold';

/**
 * N7 featured-event hero (Canvas 6): a night band (ADR-100), text 5fr / cover 6fr
 * (cover first on phones). Chip + a "When / Where" list, then the phase
 * panel — the phase repeated as the sentence's first word, and a countdown
 * when there is something to count down to — price and tickets left, and
 * the actions. Every word comes from `heroCopy`, so the copy is tested
 * once, without rendering.
 *
 * "Get tickets" only while registration is open; otherwise "Event details"
 * is the one action, never a disabled button.
 */
export function Hero({ featured, now }: { featured: HomeEvent; now: Date }) {
  const { event, phase, offer, availableTotal, coverUrl, listing } = featured;
  const locale = useLocale();
  const t = useTranslations('hero');
  const shell = useTranslations('shell');
  const cta = useTranslations('cta');
  const venueText = useTranslations('venue');
  const copy = heroCopy({ phase, event, offer, availableTotal, now, locale, listing });
  // The event came through forPublic: a private venue is already gone.
  const venue = publicVenue(event);
  const href = `/events/${event.slug}`;

  return (
    <section
      aria-labelledby="hero-title"
      data-testid="home-hero"
      data-phase={phase}
      className="bg-night text-soft"
    >
      <div className="mx-auto grid max-w-360 grid-cols-1 items-center gap-6 px-4 pt-4 pb-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:px-16 lg:pt-16 lg:pb-24">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-mono text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {t('eyebrow')}
              </p>
              <PhaseChip
                phase={phase}
                registrationOpensAt={event.registrationOpensAt}
                earlyBirdOnSale={offer.earlyBirdOnSale}
                variant="hero"
                className="gap-2 text-sm"
                ticketSite={listing?.host}
              />
            </div>
            <h1
              id="hero-title"
              className="text-[30px] leading-[1.05] font-bold tracking-tight text-balance text-foreground lg:text-[48px]"
            >
              {event.title}
            </h1>
            <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2 text-base leading-[1.45] lg:text-lg">
              <dt className="text-muted-foreground">{t('when')}</dt>
              <dd className="text-foreground tabular">
                {t('inDhaka', { when: formatDhakaLong(event.startsAt, locale) })}
              </dd>
              {venue.text || venue.isPrivate ? (
                <>
                  <dt className="text-muted-foreground">{t('where')}</dt>
                  <dd className="flex flex-col gap-1 text-foreground">
                    {venue.text ? <span>{venue.text}</span> : null}
                    {venue.isPrivate ? (
                      <span className="inline-flex items-center gap-2 text-sm text-soft">
                        <LockIcon className="shrink-0" />
                        {venueText('privateNote')}
                      </span>
                    ) : null}
                  </dd>
                </>
              ) : null}
            </dl>
          </div>

          <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
            <p className="text-base leading-normal text-pretty text-foreground tabular">
              <strong className="font-semibold">{copy.phaseWord}</strong> {copy.sentence}
            </p>
            {copy.countdown ? (
              <Countdown
                // A new target (sales just opened, now counting to the
                // close) is a new countdown with its own refresh-once.
                key={copy.countdown.target.toISOString()}
                label={copy.countdown.label}
                target={copy.countdown.target.toISOString()}
              />
            ) : null}
          </div>

          {copy.priceLabel ? (
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular">
              <span className="font-heading text-2xl font-semibold text-foreground">
                {copy.priceLabel}
              </span>
              {copy.leftLabel ? <span className="text-base">{copy.leftLabel}</span> : null}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {copy.ticketSite ? (
              // ADR-098: tickets are on another site; say which before leaving.
              <>
                <a
                  href={copy.ticketSite.url}
                  target="_blank"
                  rel="noopener"
                  className={`${bandButton} flex-auto bg-cta px-7 text-cta-foreground hover:bg-cta-hover lg:flex-none`}
                >
                  {cta('ticketsOn', { site: copy.ticketSite.host })}
                  <span aria-hidden="true">&nbsp;↗</span>
                  <span className="sr-only">{cta('newTab', { site: copy.ticketSite.host })}</span>
                </a>
                <Link href={href} className={`${bandButton} px-4 text-foreground hover:bg-wash`}>
                  {t('detailsArrow')}
                </Link>
              </>
            ) : copy.canBuy ? (
              <>
                <Link
                  href={`${href}/register`}
                  className={`${bandButton} flex-auto bg-cta px-7 text-cta-foreground hover:bg-cta-hover lg:flex-none`}
                >
                  {shell('getTickets')}
                </Link>
                <Link href={href} className={`${bandButton} px-4 text-foreground hover:bg-wash`}>
                  {t('detailsArrow')}
                </Link>
              </>
            ) : (
              <Link
                href={href}
                className={`${bandButton} flex-auto border border-control px-7 text-foreground hover:border-accent-ink lg:flex-none`}
              >
                {t('details')}
              </Link>
            )}
          </div>
        </div>

        {/* Cover first on phones, right column from lg. */}
        <div className="order-first min-w-0 lg:order-0">
          {coverUrl ? (
            // The page's largest paint, already in the server HTML: fetched
            // first, never lazy (next/image defaults to lazy).
            <Image
              src={coverUrl}
              alt=""
              width={1200}
              height={630}
              sizes={BAND_COVER_SIZES}
              loading="eager"
              fetchPriority="high"
              data-testid="hero-cover"
              className={`${bandCover} object-cover`}
            />
          ) : (
            <CoverPlaceholder />
          )}
        </div>
      </div>
    </section>
  );
}
