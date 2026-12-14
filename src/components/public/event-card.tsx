import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import Link from '@/i18n/link';
import { formatBDT } from '@/server/lib/money';
import { publicVenue } from '@/server/lib/venue';
import type { HomeEvent } from '@/server/services/events.service';
import { PhaseChip } from '@/components/public/phase-chip';
import { formatDhakaCardDate } from '@/lib/time';
import { cn } from '@/lib/utils';

function LockIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * Cover widths for next/image's `sizes` (ADR-033). A card is one of two
 * (md) or up to three (lg) columns of the 1440 wrap; half the viewport
 * covers both without a separate rule per grid. The wide card's cover is
 * the 7fr of 7fr/5fr from lg. The 16:10 box is a little taller than a
 * 1200×630 cover, so the cover fills its height and loses some of each side:
 * it is drawn about 1.2× the box's width, which these generous widths allow.
 */
const CARD_COVER_SIZES = '(min-width: 1440px) 656px, (min-width: 768px) 50vw, 100vw';
const WIDE_COVER_SIZES = '(min-width: 1440px) 764px, (min-width: 1024px) 55vw, 100vw';

/**
 * V1c event card (ADR-100, the V0 canvas): the whole card is one link to the
 * event page. The cover on top (a fixed 16:10 box, so nothing moves when it
 * loads), then the date line, the title, the venue, and a foot with the
 * from-price and the phase pill. Used by the home page's "Also upcoming"
 * grid and by /events. Props only: the caller has already read the event,
 * its phase and its offer (`HomeEvent`), and passes the clock for the date
 * line's year rule.
 *
 * The card stays in the site's colours: an event's own colour paints only
 * its hero (ADR-100). It lifts on hover, except under reduced motion. A sold
 * out show keeps its price, greyed, never struck through.
 *
 * `wide` is the lone card on a desktop row: horizontal, cover 7fr / body
 * 5fr, with a bigger title. Below `lg` it is the ordinary stacked card.
 */
export function EventCard({
  item,
  now,
  variant = 'default',
  headingLevel = 3,
}: {
  item: HomeEvent;
  /** The request's clock: a show in another year gets its year on the date line. */
  now: Date;
  variant?: 'default' | 'wide';
  /** 3 under a section heading (home); 2 when the cards sit right under the page's h1 (/events). */
  headingLevel?: 2 | 3;
}) {
  const { event, phase, offer, coverUrl, listing } = item;
  // ADR-098: a listed-only event's price is its listed one, shown only.
  const fromPricePaisa = listing ? listing.fromPricePaisa : offer.fromPricePaisa;
  const wide = variant === 'wide';
  const Title = headingLevel === 2 ? 'h2' : 'h3';
  // The event came through forPublic: a private venue is already gone.
  const venue = publicVenue(event);
  const locale = useLocale();
  const hero = useTranslations('hero');
  const venueText = useTranslations('venue');

  return (
    <Link
      href={`/events/${event.slug}`}
      data-testid="event-card"
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground transition-[translate,border-color] duration-300 ease-out hover:-translate-y-1.5 hover:border-control motion-reduce:hover:translate-y-0',
        wide && 'lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-stretch',
      )}
    >
      {/* The card clips the cover, so it has no radius of its own. */}
      <div className="aspect-16/10 w-full shrink-0 bg-surface-raised">
        {coverUrl ? (
          <Image
            src={coverUrl}
            alt=""
            width={1200}
            height={630}
            sizes={wide ? WIDE_COVER_SIZES : CARD_COVER_SIZES}
            className="size-full object-cover"
          />
        ) : (
          // No cover yet: the title on the raised surface, so the box is
          // never an empty hole. Hidden: the heading below already says it.
          <div
            aria-hidden="true"
            data-testid="card-cover-placeholder"
            className="flex size-full items-end p-5 font-heading text-[26px] leading-[0.95] font-extrabold wrap-break-word text-soft uppercase"
          >
            {event.title}
          </div>
        )}
      </div>
      <div
        className={cn(
          'flex flex-1 flex-col gap-1.5 px-5 pt-4 pb-5',
          wide && 'lg:justify-center lg:px-10 lg:py-8',
        )}
      >
        <p className="text-sm font-semibold text-accent-ink tabular">
          {formatDhakaCardDate(event.startsAt, now, locale)}
        </p>
        <Title
          className={cn(
            'font-heading text-[20px] leading-[1.2] font-bold tracking-[-0.01em] text-pretty wrap-break-word',
            wide && 'lg:text-[30px]',
          )}
        >
          {event.title}
        </Title>
        {venue.text ? <p className="text-sm text-muted-foreground">{venue.text}</p> : null}
        {venue.isPrivate ? (
          <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <LockIcon />
            {venueText('privateNote')}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3.5">
          {fromPricePaisa !== null ? (
            <span
              className={cn(
                'text-base font-semibold tabular',
                phase === 'sold_out' ? 'text-muted-foreground' : 'text-foreground',
              )}
            >
              {hero('from', { price: formatBDT(fromPricePaisa, locale) })}
            </span>
          ) : null}
          <PhaseChip
            phase={phase}
            registrationOpensAt={event.registrationOpensAt}
            earlyBirdOnSale={offer.earlyBirdOnSale}
            variant="card"
            size="sm"
            className="ml-auto"
            ticketSite={listing?.host}
          />
        </div>
      </div>
    </Link>
  );
}
