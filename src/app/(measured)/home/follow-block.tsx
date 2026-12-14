import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { primaryButton } from './hero';
import { FacebookIcon } from './icons';
import { homeColumn, homeSection, sectionTitle } from './section-heading';

/**
 * N9 follow block: where the next show is announced. The page renders it
 * only with a Facebook URL and a show on the hero — the dormant hero
 * already leads with "Follow on Facebook".
 */
export function FollowBlock({ facebookUrl }: { facebookUrl: string }) {
  const t = useTranslations('home');
  return (
    <section aria-labelledby="follow-heading" className={homeSection}>
      <div
        className={cn(
          homeColumn,
          'reveal flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 lg:flex-row lg:items-center lg:p-12',
        )}
      >
        <div className="flex max-w-160 flex-col gap-2">
          <h2 id="follow-heading" className={sectionTitle}>
            {t('followTitle')}
          </h2>
          <p className="text-base leading-[1.6] text-pretty text-muted-foreground lg:text-lg">
            {t('followBody')}
          </p>
        </div>
        <a
          href={facebookUrl}
          target="_blank"
          rel="noreferrer"
          className={cn(primaryButton, 'shrink-0')}
        >
          <FacebookIcon />
          {t('followFacebook')}
          <span className="sr-only">{t('newTab')}</span>
        </a>
      </div>
    </section>
  );
}
