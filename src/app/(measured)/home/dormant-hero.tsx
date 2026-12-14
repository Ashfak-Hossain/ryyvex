import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import Link from '@/i18n/link';
import type { HomeEvent } from '@/server/services/events.service';
import { HeroRings } from '@/components/public/hero-rings';
import { BAND_COVER_SIZES, CoverPlaceholder, bandCover } from './cover-placeholder';
import { primaryButton, secondaryButton } from './hero';
import { FacebookIcon } from './icons';
import { monthAndCity } from './past-strip';

/**
 * The home page between shows (Canvas 6, H2 dormant), most of the year, in
 * the V1c band: night, violet rings (no event, so the brand's own colour),
 * the same 6fr/5fr grid as the hero. It points at what exists: Facebook,
 * where the next show goes up first, and the last show, as proof the nights
 * are real. With no past show either, the brand mark holds the cover's
 * place.
 */
export function DormantHero({
  lastShow,
  facebookUrl,
}: {
  /** The most recent show that has started (`past[0]`), or null. */
  lastShow: HomeEvent | null;
  facebookUrl: string | null;
}) {
  const t = useTranslations('home');
  const locale = useLocale();
  return (
    <section
      aria-labelledby="dormant-title"
      data-testid="home-dormant"
      className="event-hue hero-band relative overflow-hidden text-foreground"
    >
      <HeroRings />
      <div className="relative mx-auto grid max-w-360 grid-cols-1 items-center gap-8 px-4 pt-5 pb-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16 lg:px-16 lg:py-20">
        <div className="flex min-w-0 flex-col gap-5">
          <p className="text-[13px] font-semibold tracking-[0.14em] text-(--ev-text) uppercase">
            {t('dormantEyebrow')}
          </p>
          <h1
            id="dormant-title"
            className="hero-rise font-heading text-[36px] leading-[1.02] font-extrabold tracking-[-0.025em] text-balance lg:text-[56px]"
          >
            {t('dormantTitle')}
          </h1>
          <p className="max-w-130 text-base leading-[1.6] text-pretty text-soft lg:text-lg">
            {t('dormantBody')}
          </p>
          {facebookUrl || lastShow ? (
            <div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row">
              {facebookUrl ? (
                <a href={facebookUrl} target="_blank" rel="noreferrer" className={primaryButton}>
                  <FacebookIcon />
                  {t('followFacebook')}
                  <span className="sr-only">{t('newTab')}</span>
                </a>
              ) : null}
              {lastShow ? (
                <Link href="/archive" className={secondaryButton}>
                  {t('seePastArrow')}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Cover on top on a phone, the right column from lg (as in the hero). */}
        {lastShow ? (
          <Link
            href={`/events/${lastShow.event.slug}`}
            className="group order-first mx-auto flex w-full max-w-140 min-w-0 flex-col gap-3 rounded-2xl lg:order-0"
          >
            {lastShow.coverUrl ? (
              <Image
                src={lastShow.coverUrl}
                alt=""
                width={1200}
                height={630}
                sizes={BAND_COVER_SIZES}
                loading="eager"
                fetchPriority="high"
                // The rings centre on this (hero-rings-draw.ts), in the middle:
                // the "Last show" label sits right under it.
                data-hero-poster=""
                data-hero-anchor="0.5"
                className={`${bandCover} object-cover`}
              />
            ) : (
              <CoverPlaceholder />
            )}
            <span className="text-sm text-muted-foreground tabular">
              {t('lastShow', { when: monthAndCity(lastShow.event, locale) })}
            </span>
            <span className="font-heading text-xl font-bold text-foreground group-hover:underline">
              {lastShow.event.title}
            </span>
          </Link>
        ) : (
          <CoverPlaceholder className="order-first mx-auto max-w-140 lg:order-0" />
        )}
      </div>
    </section>
  );
}
