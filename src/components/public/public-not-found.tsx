import { useLocale, useTranslations } from 'next-intl';
import { localisedPath } from '@/i18n/locales';
import { ButtonLink } from '@/components/button-link';

/**
 * A8 404, in the band of every other page (V1d, ADR-100): night with the
 * brand's violet glow, filling the space between the header and the footer.
 */
export default function PublicNotFound() {
  const t = useTranslations('errors');
  const locale = useLocale();
  return (
    <main className="brand-band flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-160 flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center lg:py-32">
        <p className="text-[13px] font-semibold tracking-[0.14em] text-accent-ink uppercase">404</p>
        <h1 className="hero-rise font-heading text-[36px] leading-[1.04] font-extrabold tracking-[-0.025em] text-balance lg:text-[52px]">
          {t('notFoundTitle')}
        </h1>
        <p className="max-w-md text-[15px] leading-relaxed text-soft lg:text-[17px]">
          {t('notFoundBody')}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <ButtonLink href={localisedPath('/', locale)} variant="cta">
            {t('seeUpcoming')}
          </ButtonLink>
          <ButtonLink href={localisedPath('/orders/find', locale)} variant="secondary">
            {t('findOrder')}
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
