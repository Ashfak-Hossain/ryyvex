import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { localisedPath } from '@/i18n/locales';
import { plainDigits, toBanglaDigits } from '@/server/lib/digits';
import { eventsService } from '@/server/container';
import { ButtonLink } from '@/components/button-link';
import { EmptyState } from '@/components/empty-state';
import { PageBand } from '@/components/public/page-band';
import { siteUrl } from '@/lib/env.public';
import { DHAKA_TZ } from '@/lib/time';
import { formatInTimeZone } from 'date-fns-tz';
import { ArchiveGrid } from './archive-grid';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations('archive'), getLocale()]);
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: { canonical: `${siteUrl()}${localisedPath('/archive', locale)}` },
  };
}

// Reads the database on every request: a show moves here the moment it starts.
export const dynamic = 'force-dynamic';

/** A6 — the archive. Proof the shows are real, even in a quiet month. */
export default async function ArchivePage() {
  const [events, t, locale] = await Promise.all([
    eventsService.getArchivePage(),
    getTranslations('archive'),
    getLocale(),
  ]);
  const years = new Set(events.map((e) => formatInTimeZone(e.event.startsAt, DHAKA_TZ, 'yyyy')));
  const since = [...years].sort()[0];

  return (
    <main className="flex flex-1 flex-col">
      <PageBand
        eyebrow={t('eyebrow')}
        title={t('title')}
        lead={
          events.length > 0
            ? t('lead', {
                count: events.length,
                n: plainDigits(events.length, locale),
                since: locale === 'bn' && since ? toBanglaDigits(since) : (since ?? ''),
              })
            : t('leadEmpty')
        }
      />

      <div className="mx-auto w-full max-w-360 px-4 py-8 lg:px-16 lg:py-16">
        {events.length > 0 ? (
          <ArchiveGrid events={events} />
        ) : (
          <EmptyState
            icon="↺"
            title={t('emptyTitle')}
            description={t('emptyBody')}
            action={
              <ButtonLink href={localisedPath('/', locale)} variant="secondary">
                {t('seeUpcoming')}
              </ButtonLink>
            }
          />
        )}
      </div>
    </main>
  );
}
