import Link from '@/i18n/link';
import { LanguageSwitch } from './language-switch';
import type { ReactNode } from 'react';
import { formatInTimeZone } from 'date-fns-tz';
import { useLocale, useTranslations } from 'next-intl';
import { type AccountLink, type FeaturedCta, accountLink } from '@/lib/public-nav';
import { DHAKA_TZ } from '@/lib/time';
import { toBanglaDigits } from '@/server/lib/digits';
import { cn } from '@/lib/utils';
import type { SiteSettings } from '@/server/services/settings.service';
import { BrandLogo } from '@/components/brand';
import { PersonIcon } from './chrome-icons';
import { FooterArt } from './footer-art';
import { MobileMenu } from './mobile-menu';
import { HeaderFrame, SiteNavLinks } from './site-nav';
import { SmoothScroll } from './smooth-scroll';

type FooterSettings = Pick<SiteSettings, 'facebookPageUrl' | 'supportEmail'>;

/**
 * Public site chrome (Canvas 6: N1–N4, N12; ADR-100's dark look). The header
 * is clear at the top and glass once the page scrolls (`HeaderFrame`); the
 * footer is the night band with the engraved concert under its links.
 */
export function SiteShell({
  children,
  session,
  cta,
  hasUpcoming = false,
  settings,
  sponsorRow,
  bangla = false,
}: {
  children: ReactNode;
  /** Buyer session, when signed in; the admin never uses the public chrome. */
  session?: { email: string } | null;
  /** The featured event while it is buyable; drives every "Get tickets". */
  cta?: FeaturedCta | null;
  /** Any upcoming show exists — the phone menu must not say "nothing is on sale" past it. */
  hasUpcoming?: boolean;
  /** Footer links and the phone menu's fallback: Facebook page and support email (B14). */
  settings: FooterSettings;
  /** The footer's "Supported by" row, rendered between the columns and the legal line. */
  sponsorRow?: ReactNode;
  /** ADR-061: Bangla is switched on (`PUBLIC_LOCALES`): show the language switch. */
  bangla?: boolean;
}) {
  const account = accountLink(Boolean(session));
  return (
    <div className="relative flex min-h-screen flex-col">
      <SmoothScroll />
      <SiteHeader
        cta={cta ?? null}
        hasUpcoming={hasUpcoming}
        account={account}
        facebook={settings.facebookPageUrl}
        bangla={bangla}
      />
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter account={account} settings={settings} sponsorRow={sponsorRow} bangla={bangla} />
    </div>
  );
}

/**
 * N3: the one accent action. Rendered only when the featured event is
 * buyable, never disabled. Brand purple on every event (ADR-100).
 */
const getTickets =
  'inline-flex h-11 items-center rounded-[10px] bg-cta font-semibold text-cta-foreground transition-colors hover:bg-cta-hover';

/**
 * N1: 72px (60 on phones), sticky, one row: brand · links · account · Get
 * tickets. Clear over the page at the top; glass (night at 72%, blurred,
 * with a border) once it scrolls (ADR-100).
 */
export function SiteHeader({
  cta,
  hasUpcoming = false,
  account,
  facebook,
  bangla = false,
}: {
  cta: FeaturedCta | null;
  hasUpcoming?: boolean;
  account: AccountLink;
  facebook: string | null;
  bangla?: boolean;
}) {
  const t = useTranslations('shell');
  const register = cta ? `/events/${cta.slug}/register` : null;
  return (
    <HeaderFrame className="sticky top-0 z-30 border-b border-border bg-night/72 transition-[background-color,border-color] duration-300 not-data-at-top:backdrop-blur-[14px] not-data-at-top:backdrop-saturate-[1.4] data-at-top:border-transparent data-at-top:bg-background print:hidden">
      <div className="mx-auto flex h-15 max-w-360 items-center justify-between gap-4 px-4 lg:h-18 lg:px-16">
        <Link href="/" aria-label={t('home')} className="flex min-h-11 items-center">
          {/* ADR-100: screen drops the black tile into the dark; the pixels stay the client's. */}
          <BrandLogo className="h-9 mix-blend-screen lg:h-10" height={40} />
        </Link>

        <nav aria-label={t('site')} className="hidden items-center gap-1 lg:flex">
          <SiteNavLinks />
          <span aria-hidden="true" className="mx-3 h-6 w-px bg-border" />
          <Link
            href={account.href}
            className="inline-flex h-11 items-center gap-2 rounded-[8px] px-3 text-[15px] font-medium text-soft transition-colors hover:text-foreground"
          >
            {account.signedIn ? <PersonIcon /> : null}
            {t(account.key)}
          </Link>
          {register ? (
            <Link href={register} className={cn(getTickets, 'ml-2 px-5')}>
              {t('getTickets')}
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-1 lg:hidden">
          {register ? (
            <Link href={register} className={cn(getTickets, 'px-4 text-sm')}>
              {t('getTickets')}
            </Link>
          ) : null}
          <MobileMenu
            cta={cta}
            hasUpcoming={hasUpcoming}
            account={account}
            facebook={facebook}
            languageSwitch={bangla ? <LanguageSwitch /> : undefined}
          />
        </div>
      </div>
    </HeaderFrame>
  );
}

const footerLink =
  'flex min-h-11 items-center text-[15px] text-soft transition-colors hover:text-accent-ink hover:underline';

/**
 * N12 in ADR-100's night: brand, blurb and the trust line; three named link
 * groups; the sponsor row (when there is one); then the engraved concert
 * (FooterArt), with © and the legal links laid over its foot (under it below lg).
 * Phones: the brand takes a full row above two columns.
 */
export function SiteFooter({
  account,
  settings,
  sponsorRow,
  bangla = false,
}: {
  account: AccountLink;
  settings: FooterSettings;
  sponsorRow?: ReactNode;
  bangla?: boolean;
}) {
  const t = useTranslations('footer');
  const shell = useTranslations('shell');
  const locale = useLocale();
  const facebook = settings.facebookPageUrl;
  const supportEmail = settings.supportEmail;
  const year = formatInTimeZone(new Date(), DHAKA_TZ, 'yyyy');
  return (
    <footer className="@container mt-16 border-t border-surface-raised bg-night text-muted-foreground lg:mt-24 print:hidden">
      <div className="mx-auto flex max-w-360 flex-col gap-8 px-4 pt-12 lg:gap-10 lg:px-16 lg:pt-20">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)_minmax(0,2fr)_minmax(0,3fr)] lg:gap-x-10">
          <div className="col-span-2 flex flex-col gap-4 lg:col-span-1">
            <span className="flex">
              <BrandLogo className="h-12 mix-blend-screen lg:h-16" height={64} title="Ryyvex" />
            </span>
            <p className="max-w-95 font-heading text-xl leading-[1.35] font-semibold text-foreground lg:text-2xl">
              {t('blurb')}
            </p>
            <p className="text-sm">{t('trust')}</p>
          </div>

          <FooterNav id="footer-tickets" title={t('tickets')}>
            <Link href="/events" className={footerLink}>
              {t('upcoming')}
            </Link>
            <Link href="/archive" className={footerLink}>
              {t('past')}
            </Link>
            <Link href="/orders/find" className={footerLink}>
              {t('findOrder')}
            </Link>
            <Link href={account.href} className={footerLink}>
              {shell(account.key)}
            </Link>
          </FooterNav>

          <FooterNav id="footer-about" title={t('about')}>
            <Link href="/about" className={footerLink}>
              {t('aboutLink')}
            </Link>
            <Link href="/contact" className={footerLink}>
              {t('contact')}
            </Link>
            {facebook ? (
              <a href={facebook} target="_blank" rel="noreferrer" className={footerLink}>
                Facebook<span aria-hidden="true">&nbsp;↗</span>
                <span className="sr-only">{t('newTab')}</span>
              </a>
            ) : null}
          </FooterNav>

          {/* Alone on its row on phones: the full width keeps an email address unbroken. */}
          <FooterNav id="footer-help" title={t('help')} className="col-span-2 lg:col-span-1">
            <Link href="/faq" className={footerLink}>
              {t('faq')}
            </Link>
            <Link href="/refund" className={footerLink}>
              {t('refund')}
            </Link>
            {supportEmail ? (
              <a href={`mailto:${supportEmail}`} className={cn(footerLink, 'wrap-anywhere')}>
                {supportEmail}
              </a>
            ) : null}
          </FooterNav>
        </div>

        {sponsorRow}
      </div>

      <FooterArt>
        <div className="mx-auto flex max-w-360 flex-col items-start justify-between gap-x-6 gap-y-1 px-4 pt-7 pb-4 text-sm text-soft lg:flex-row lg:items-center lg:px-16">
          <span>{t('copyright', { year: locale === 'bn' ? toBanglaDigits(year) : year })}</span>
          <nav aria-label={t('legal')} className="flex flex-wrap gap-x-5 gap-y-1">
            <LegalLink href="/terms">{t('terms')}</LegalLink>
            <LegalLink href="/privacy">{t('privacy')}</LegalLink>
            <LegalLink href="/refund">{t('refund')}</LegalLink>
          </nav>
          {bangla ? <LanguageSwitch className="text-soft" /> : null}
        </div>
      </FooterArt>
    </footer>
  );
}

/**
 * One column: an `<h2>` overline that also names the landmark (so it is
 * announced once, not as both label and heading), then 44px link rows.
 */
function FooterNav({
  id,
  title,
  className,
  children,
}: {
  /** Fixed, not from the title: the title is translated. */
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <nav aria-labelledby={id} className={cn('flex flex-col', className)}>
      {/* font-sans: the base layer sets every h2 in Archivo; this is an overline. */}
      <h2
        id={id}
        className="mb-2 font-sans text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase"
      >
        {title}
      </h2>
      {children}
    </nav>
  );
}

function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-soft transition-colors hover:text-accent-ink hover:underline"
    >
      {children}
    </Link>
  );
}
