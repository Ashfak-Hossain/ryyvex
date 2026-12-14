import Image from 'next/image';
import { useTranslations } from 'next-intl';
import Link from '@/i18n/link';
import type { EventPhase } from '@/server/lib/event-phase';
import { Countdown } from '@/components/public/countdown';
import { PhaseChip } from '@/components/public/phase-chip';
import { PosterTilt } from '@/components/public/poster-tilt';
import { PresentedBy } from '@/components/public/sponsors/presented-by';
import { cn } from '@/lib/utils';
import { CalendarIcon, PinIcon } from '../../home/icons';

type Sponsor = Parameters<typeof PresentedBy>[0]['sponsor'];

interface Props {
  title: string;
  phase: EventPhase;
  coverUrl: string | null;
  registrationOpensAt: Date | null;
  /** "closes 15 Dec, 11:59 PM", shown only while selling. */
  closesLine: string | null;
  earlyBirdOnSale: boolean;
  /** ADR-098: a listed-only event's ticket site. */
  ticketSite: string | null;
  /** "1 Oct 2030, 7:00 PM (Dhaka)", or "Happened …" once past. */
  dateLine: string;
  venueLine: string | null;
  /** P7: the start, while the event is upcoming. */
  startsIn: Date | null;
  presenter: Sponsor | null;
}

/**
 * V1b title band (ADR-100): the event's own colour on night, the title and
 * its facts as chips on the left, the poster on the right (on top on a
 * phone). The colour (`event-hue`, Violet until the event colour slice) paints
 * only this band: the glow, the poster's ground and shadow, the chips and
 * the closing line. The one action stays brand purple, in the ticket panel.
 *
 * The poster box has a fixed ratio, so nothing moves when the cover loads.
 * Covers are stored as uploaded (ADR-007), any shape, so it is cropped to
 * fill; one <Image> for both layouts, so the browser fetches it once.
 */
export function TitleBand({
  title,
  phase,
  coverUrl,
  registrationOpensAt,
  closesLine,
  earlyBirdOnSale,
  ticketSite,
  dateLine,
  venueLine,
  startsIn,
  presenter,
}: Props) {
  const t = useTranslations('event');
  const hero = useTranslations('hero');
  const past = phase === 'past';

  return (
    <section className="event-hue event-band text-foreground" data-testid="event-band">
      <div className="mx-auto grid w-full max-w-360 gap-6 px-4 pt-5 pb-8 lg:grid-cols-12 lg:items-center lg:gap-x-12 lg:px-16 lg:py-14">
        <PosterTilt className="lg:order-last lg:col-span-5">
          <div
            className={cn(
              'event-poster relative aspect-16/10 overflow-hidden rounded-2xl',
              past && 'grayscale',
            )}
          >
            {coverUrl ? (
              // The largest paint at every width, so not lazy (ADR-033).
              <Image
                src={coverUrl}
                alt=""
                width={1200}
                height={630}
                sizes="(min-width: 1440px) 540px, (min-width: 1024px) 40vw, 100vw"
                loading="eager"
                fetchPriority="high"
                className="size-full object-cover"
                data-testid="event-cover"
              />
            ) : (
              // No cover yet: the title on the event's deep shade, so the
              // box is never an empty hole. Hidden from the tree: the h1
              // already says it.
              <div
                aria-hidden="true"
                data-testid="event-cover-placeholder"
                className="flex size-full items-center justify-center p-6 text-center font-heading text-[26px] leading-tight font-extrabold text-balance wrap-break-word lg:text-[32px]"
              >
                {title}
              </div>
            )}
          </div>
        </PosterTilt>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7 lg:gap-5">
          <Link
            href={past ? '/archive' : '/events'}
            className="w-fit text-sm text-muted-foreground hover:text-foreground"
          >
            {past ? t('backPast') : t('backAll')}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <PhaseChip
              phase={phase}
              registrationOpensAt={registrationOpensAt}
              earlyBirdOnSale={earlyBirdOnSale}
              variant="card"
              size="sm"
              ticketSite={ticketSite ?? undefined}
            />
            {closesLine ? (
              <span className="text-[12px] tracking-[0.08em] text-(--ev-text) uppercase tabular">
                {closesLine}
              </span>
            ) : null}
          </div>
          <h1 className="font-heading text-[34px] leading-[1.05] font-extrabold tracking-tight text-pretty wrap-break-word lg:text-[56px] lg:leading-[1.02]">
            {title}
          </h1>
          <div className="flex flex-wrap gap-2.5">
            <span className="event-chip inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-medium tabular lg:text-[15px]">
              <CalendarIcon className="shrink-0" />
              {dateLine}
            </span>
            {venueLine ? (
              <span
                className="event-chip inline-flex min-w-0 items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-medium lg:text-[15px]"
                data-testid="event-venue-line"
              >
                <PinIcon className="shrink-0" />
                <span className="min-w-0 truncate">{venueLine}</span>
              </span>
            ) : null}
          </div>
          {startsIn ? (
            <div className="pt-1">
              <Countdown
                key={startsIn.toISOString()}
                label={hero('countdownStart')}
                target={startsIn.toISOString()}
              />
            </div>
          ) : null}
          {presenter ? <PresentedBy sponsor={presenter} /> : null}
        </div>
      </div>
    </section>
  );
}
