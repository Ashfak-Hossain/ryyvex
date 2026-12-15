import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { groupDigits } from '@/server/lib/digits';
import { notFound } from 'next/navigation';
import { eventsService, sponsorsService } from '@/server/container';
import { EventNotFoundError } from '@/server/lib/errors';
import { eventListing } from '@/server/lib/event-listing';
import { offerSummary } from '@/server/lib/event-offer';
import { eventPhase, startCountdownTarget } from '@/server/lib/event-phase';
import { formatBDT } from '@/server/lib/money';
import { publicVenue, publicVenueLine } from '@/server/lib/venue';
import { JsonLd } from '@/components/json-ld';
import { RichText } from '@/components/rich-text';
import { REGISTRATION_CLOSES_DAYS_BEFORE } from '@/content/site';
import { getSiteSettings } from '@/lib/settings';
import { buildEventMetadata, siteUrl } from '@/lib/seo';
import { buildEventJsonLd } from '@/lib/structured-data';
import { formatDhakaLong, formatDhakaShort } from '@/lib/time';
import { EventCta } from './cta';
import { EventSponsors } from './event-sponsors';
import { PhaseNotice } from '@/components/public/phase-notice';
import { SectionCard, TickList } from './section-card';
import { ShareRow } from './share-row';
import { TicketPanel } from './ticket-panel';
import { TitleBand } from './title-band';

interface Props {
  params: Promise<{ slug: string }>;
}

async function load(slug: string) {
  try {
    return await eventsService.getPublicEvent(slug);
  } catch (err: unknown) {
    if (err instanceof EventNotFoundError) notFound();
    throw err;
  }
}

/** Open Graph from the server HTML — this is what Facebook reads. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [{ event, ticketTypes, listedTicketTypes }, locale] = await Promise.all([
    load(slug),
    getLocale(),
  ]);
  const listing = eventListing(event, listedTicketTypes);
  return buildEventMetadata({
    locale,
    event,
    coverUrl: eventsService.coverImageUrl(event),
    // Same from-price rule as the page and the home cards (ADR-032): a share
    // preview must never quote an Early Bird that has ended or sold out.
    // A listed-only event quotes its listed price (ADR-098).
    fromPricePaisa: listing
      ? listing.fromPricePaisa
      : offerSummary(ticketTypes, event, new Date()).fromPricePaisa,
    siteUrl: siteUrl(),
  });
}

// V1b (ADR-100), all phases from one `eventPhase` value: the title band
// with the poster beside the title, titled section cards in the main
// column, a sticky ticket panel on desktop and a sticky CTA bar on a phone.
export default async function PublicEventPage({ params }: Props) {
  const { slug } = await params;
  const { event, ticketTypes, listedTicketTypes } = await load(slug);
  const now = new Date();
  // ADR-098: set for a listed-only event; its tickets are sold on another site.
  const listing = eventListing(event, listedTicketTypes);

  const availableTotal = ticketTypes.reduce(
    (n, t) => n + Math.max(0, t.quantityTotal - t.quantitySold - t.quantityReserved),
    0,
  );
  const phase = eventPhase({ event, availableTotal, now });
  const coverUrl = eventsService.coverImageUrl(event);
  const pageUrl = `${siteUrl()}/events/${event.slug}`;
  const [settings, { presenter, sponsors }, locale, t, hero, venueText] = await Promise.all([
    getSiteSettings(),
    // ADR-101: this event's own sponsors. The presenter is read by id, so an
    // event-only one (never in the footer's site-wide list) still shows; a
    // hidden one shows nothing; a deleted one is already null (ON DELETE SET NULL).
    sponsorsService.listForEvent(event.id, event.presentingSponsorId),
    getLocale(),
    getTranslations('event'),
    getTranslations('hero'),
    getTranslations('venue'),
  ]);
  const facebook = settings.facebookPageUrl;
  const past = phase === 'past';
  // P7: every upcoming event counts down to its start; at zero the clock
  // refreshes the page, which then renders as past, without it.
  const startsIn = startCountdownTarget({ phase, startsAt: event.startsAt, now });

  const dateLine = hero('inDhaka', { when: formatDhakaLong(event.startsAt, locale) });
  // The event came through forPublic: a private venue is already gone.
  const venue = publicVenue(event);
  const venueLine = publicVenueLine(event);
  const mapsHref = venue.mapsQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.mapsQuery)}`
    : null;

  const selling = phase === 'open' || phase === 'closing_soon';
  // The same rule as the home page's cards (Canvas 6, decision 5): the
  // from-price counts what can still be bought, and the Early Bird row is
  // highlighted only while it sells.
  const offer = offerSummary(ticketTypes, event, now);

  const ctaFor = (withNote: boolean) => (
    <EventCta
      withNote={withNote}
      phase={phase}
      slug={event.slug}
      registrationOpensAt={event.registrationOpensAt}
      registrationClosesAt={event.registrationClosesAt}
      availableTotal={availableTotal}
      hideAvailability={event.hideAvailability}
      facebookUrl={facebook}
      now={now}
      ticketSite={listing}
    />
  );
  const cta = ctaFor(true);

  const panel = (withCta: boolean) => (
    <TicketPanel
      phase={phase}
      ticketTypes={ticketTypes}
      listedTicketTypes={listedTicketTypes}
      listing={listing}
      now={now}
      highlightId={offer.highlightId}
      hideCounts={event.hideAvailability}
      cta={withCta ? cta : undefined}
    />
  );

  const detailLabel =
    'text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase lg:text-xs';
  const detailValue = 'font-heading text-[17px] font-semibold text-pretty lg:text-[19px]';

  return (
    <article className="flex flex-1 flex-col" data-phase={phase}>
      {/* ADR-042: what search engines and AI assistants read about this event. */}
      <JsonLd
        data={buildEventJsonLd({
          event,
          ticketTypes,
          listing: listing ? { url: listing.url, rows: listedTicketTypes } : null,
          coverUrl,
          siteUrl: siteUrl(),
          now,
        })}
      />
      <TitleBand
        title={event.title}
        phase={phase}
        coverUrl={coverUrl}
        registrationOpensAt={event.registrationOpensAt}
        closesLine={
          selling && event.registrationClosesAt
            ? t('closesAt', { when: formatDhakaShort(event.registrationClosesAt, locale) })
            : null
        }
        earlyBirdOnSale={offer.earlyBirdOnSale}
        ticketSite={listing?.host ?? null}
        dateLine={past ? t('happened', { when: dateLine }) : dateLine}
        venueLine={venueLine}
        startsIn={startsIn}
        presenter={presenter}
      />

      <div className="mx-auto w-full max-w-360 px-4 py-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-x-8 lg:px-16 lg:py-12">
        {/* Main column */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-7 lg:gap-6">
          <PhaseNotice
            phase={phase}
            registrationOpensAt={event.registrationOpensAt}
            registrationClosesAt={event.registrationClosesAt}
            now={now}
          />

          {/* Phone: the tickets come first; on desktop the sticky column carries them. */}
          <div className="lg:hidden">{panel(false)}</div>

          {event.description ? (
            <SectionCard id="about-heading" title={t('aboutNight')}>
              <RichText
                description={event.description}
                className="max-w-160 text-[16px] text-pretty text-foreground lg:text-[17px]"
              />
            </SectionCard>
          ) : null}

          <SectionCard id="details-heading" title={t('details')}>
            <dl className="grid gap-5 sm:grid-cols-3 sm:gap-4">
              <div className="flex flex-col gap-1">
                <dt className={detailLabel}>{past ? t('was') : t('when')}</dt>
                <dd className={`${detailValue} tabular`}>
                  {formatDhakaShort(event.startsAt, locale)}
                </dd>
                {event.endsAt ? (
                  <dd className="text-[13px] text-muted-foreground tabular">
                    {t('endsAround', { when: formatDhakaShort(event.endsAt, locale) })}
                  </dd>
                ) : null}
              </div>
              <div className="flex flex-col gap-1">
                <dt className={detailLabel}>{t('venue')}</dt>
                <dd className={detailValue} data-testid="event-venue">
                  {venue.text ?? (venue.isPrivate ? t('venuePrivate') : t('venueTba'))}
                </dd>
                {venue.isPrivate ? (
                  <dd className="text-[13px] text-muted-foreground" data-testid="event-venue-note">
                    {venueText('privateNote')}
                  </dd>
                ) : null}
                {mapsHref ? (
                  <dd className="text-[13px]">
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent-ink underline underline-offset-2"
                    >
                      {t('openInMaps')}
                    </a>
                  </dd>
                ) : null}
              </div>
              <div className="flex flex-col gap-1">
                <dt className={detailLabel}>{t('entry')}</dt>
                <dd className={detailValue}>
                  {listing ? t('entryListed', { site: listing.host }) : t('qrTicket')}
                </dd>
                {listing ? null : (
                  <dd className="text-[13px] text-muted-foreground">{t('entryNote')}</dd>
                )}
              </div>
            </dl>
          </SectionCard>

          {!past ? (
            <SectionCard id="good-to-know-heading" title={t('goodToKnow')}>
              <TickList
                items={
                  listing
                    ? // Our ticket rules don't apply: the ticket site's do.
                      [t('listedRule', { site: listing.host })]
                    : [
                        t('namedRule', {
                          days: groupDigits(REGISTRATION_CLOSES_DAYS_BEFORE, locale),
                        }),
                        t('payRule', { promise: settings.verificationPromise }),
                        t('refundRule'),
                      ]
                }
              />
            </SectionCard>
          ) : null}

          <EventSponsors sponsors={sponsors} />

          {!past ? <ShareRow url={pageUrl} title={event.title} /> : null}
        </div>

        {/* Desktop sticky ticket panel */}
        <aside className="sticky top-24 hidden lg:col-span-5 lg:col-start-8 lg:block xl:col-span-4 xl:col-start-9">
          {panel(true)}
        </aside>
      </div>
      {/* Mobile sticky CTA bar. The price sits beside a plain "Register"
          only while open. Closing soon, the button carries the count
          ("Register — 31 tickets left") and needs the whole row; beside the
          price it pushed a 390px page sideways. The bar has no note under
          the button (`ctaFor(false)`): the close time is in the PhaseNotice
          and the title band's chip, and a listed event's "Sold on" line in
          the ticket panel's footer. */}
      <div className="sticky bottom-0 mt-auto flex items-center gap-3 border-t border-border bg-night/90 px-4 pt-3 pb-5 backdrop-blur lg:hidden">
        {listing && listing.fromPricePaisa !== null ? (
          <span className="shrink-0 text-[15px] font-bold tabular">
            {t('fromLower', { price: formatBDT(listing.fromPricePaisa, locale) })}
          </span>
        ) : null}
        {offer.fromPricePaisa !== null && phase === 'open' ? (
          <div className="flex shrink-0 flex-col">
            <span className="text-[15px] font-bold tabular">
              {t('fromLower', { price: formatBDT(offer.fromPricePaisa, locale) })}
            </span>
            {event.registrationClosesAt ? (
              <span className="text-[12px] text-muted-foreground tabular">
                {t('closesAt', { when: formatDhakaShort(event.registrationClosesAt, locale) })}
              </span>
            ) : null}
          </div>
        ) : null}
        {/* min-w-0: however long the label, the bar never widens the page. */}
        <div className="flex min-w-0 flex-1 flex-col gap-2" data-testid="mobile-cta">
          {ctaFor(false)}
        </div>
      </div>
    </article>
  );
}
