import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import Link from '@/i18n/link';
import { heroCopy } from '@/server/lib/hero-copy';
import { publicVenue } from '@/server/lib/venue';
import type { HomeEvent } from '@/server/services/events.service';
import { Countdown } from '@/components/public/countdown';
import { HeroRings } from '@/components/public/hero-rings';
import { PhaseChip } from '@/components/public/phase-chip';
import { PosterTilt } from '@/components/public/poster-tilt';
import { TicketStub } from '@/components/public/ticket-stub';
import { formatDhakaLong } from '@/lib/time';
import { cn } from '@/lib/utils';
import { BAND_COVER_SIZES } from './cover-placeholder';
import { CalendarIcon, LockIcon, PinIcon } from './icons';

/** The hero's buttons: 56px, full width on a phone (stacked), side by side from sm. */
const heroButton =
  'inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold sm:w-auto';
/** The one main action: brand purple on every event (ADR-100), never the event's colour. */
export const primaryButton = cn(
  heroButton,
  'bg-cta text-cta-foreground shadow-[0_12px_40px_-12px] shadow-cta/85 hover:bg-cta-hover',
);
export const secondaryButton = cn(
  heroButton,
  'border border-control bg-background/40 text-foreground hover:border-accent-ink',
);
const chip =
  'event-chip inline-flex min-w-0 items-center gap-2 rounded-2xl px-3.5 py-2 text-[14px] font-medium lg:text-[15px]';

/**
 * V1c home hero (ADR-100, the V0 canvas): the next show on the night band,
 * in its own colour (`event-hue`; violet until the event colour slice).
 * Rings of light turn behind the poster (HeroRings); the eyebrow's dot
 * pulses; the title rises once on load. Left: the title, the date and
 * venue as chips, the phase sentence, the countdown and the actions.
 * Right (on top on a phone): the poster, tilting with a mouse, and the
 * ticket stub with the price and the phase.
 *
 * Every word comes from `heroCopy`, so the copy is tested once without
 * rendering. "Get tickets" only while registration is open; otherwise
 * "Event details" is the one action, never a disabled button.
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
      className="event-hue hero-band relative overflow-hidden text-foreground"
    >
      <HeroRings />
      <div className="relative mx-auto grid max-w-360 grid-cols-1 items-center gap-8 px-4 pt-5 pb-12 lg:min-h-155 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16 lg:px-16 lg:pt-14 lg:pb-24">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-4 lg:gap-5">
            <p className="inline-flex items-center gap-2.5 text-[13px] font-semibold tracking-[0.14em] text-(--ev-text) uppercase">
              <span aria-hidden="true" className="hero-dot size-2 shrink-0 rounded-full" />
              {t('eyebrow')}
            </p>
            <h1
              id="hero-title"
              className="hero-rise font-heading text-[40px] leading-[1.02] font-extrabold tracking-[-0.025em] text-pretty wrap-break-word lg:text-[68px] lg:leading-[0.98]"
            >
              {event.title}
            </h1>
            {/* The facts as chips; each keeps its name for a screen reader. */}
            <dl className="flex flex-wrap gap-2.5">
              <div className={chip}>
                <CalendarIcon className="shrink-0 text-(--ev-text)" />
                <dt className="sr-only">{t('when')}</dt>
                <dd className="tabular">
                  {t('inDhaka', { when: formatDhakaLong(event.startsAt, locale) })}
                </dd>
              </div>
              {venue.text || venue.isPrivate ? (
                <div className={chip}>
                  <PinIcon className="shrink-0 text-(--ev-text)" />
                  <dt className="sr-only">{t('where')}</dt>
                  <dd className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    {venue.text ? <span>{venue.text}</span> : null}
                    {venue.isPrivate ? (
                      <span className="inline-flex items-center gap-1.5 text-sm text-soft">
                        <LockIcon className="shrink-0" />
                        {venueText('privateNote')}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
            </dl>
            <p className="max-w-140 text-base leading-normal text-pretty text-soft tabular lg:text-lg">
              <strong className="font-semibold text-foreground">{copy.phaseWord}</strong>{' '}
              {copy.sentence}
              {copy.leftLabel ? (
                <span className="mt-1 block text-foreground">{copy.leftLabel}</span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-5">
            {copy.countdown ? (
              <Countdown
                // A new target (sales just opened, now counting to the
                // close) is a new countdown with its own refresh-once.
                key={copy.countdown.target.toISOString()}
                label={copy.countdown.label}
                target={copy.countdown.target.toISOString()}
              />
            ) : null}
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              {copy.ticketSite ? (
                // ADR-098: tickets are on another site; say which before leaving.
                <>
                  <a
                    href={copy.ticketSite.url}
                    target="_blank"
                    rel="noopener"
                    className={primaryButton}
                  >
                    {cta('ticketsOn', { site: copy.ticketSite.host })}
                    <span aria-hidden="true">↗</span>
                    <span className="sr-only">{cta('newTab', { site: copy.ticketSite.host })}</span>
                  </a>
                  <Link href={href} className={secondaryButton}>
                    {t('detailsArrow')}
                  </Link>
                </>
              ) : copy.canBuy ? (
                <>
                  <Link href={`${href}/register`} className={primaryButton}>
                    {shell('getTickets')}
                  </Link>
                  <Link href={href} className={secondaryButton}>
                    {t('detailsArrow')}
                  </Link>
                </>
              ) : (
                <Link href={href} className={secondaryButton}>
                  {t('details')}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Poster on top on a phone, the right column from lg. */}
        <div className="order-first mx-auto flex w-full max-w-140 min-w-0 flex-col gap-5 lg:order-0">
          <PosterTilt>
            <div
              data-hero-poster=""
              className="event-poster relative aspect-16/10 overflow-hidden rounded-2xl"
            >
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
                  className="size-full object-cover"
                />
              ) : (
                // No cover yet: the title on the event's deep shade, so the box
                // is never an empty hole. Hidden: the h1 already says it.
                <div
                  aria-hidden="true"
                  data-testid="hero-cover-placeholder"
                  className="flex size-full items-center justify-center p-6 text-center font-heading text-[26px] leading-tight font-extrabold text-balance wrap-break-word lg:text-[32px]"
                >
                  {event.title}
                </div>
              )}
            </div>
          </PosterTilt>
          <TicketStub
            priceLabel={copy.priceLabel}
            phase={
              <PhaseChip
                phase={phase}
                registrationOpensAt={event.registrationOpensAt}
                earlyBirdOnSale={offer.earlyBirdOnSale}
                variant="hero"
                className="gap-2 text-sm"
                ticketSite={listing?.host}
              />
            }
          />
        </div>
      </div>
    </section>
  );
}
