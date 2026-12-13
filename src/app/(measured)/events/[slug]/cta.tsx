import { differenceInCalendarDays } from 'date-fns';
import { useLocale, useTranslations } from 'next-intl';
import { localisedPath } from '@/i18n/locales';
import { plainDigits } from '@/server/lib/digits';
import type { EventPhase } from '@/server/lib/event-phase';
import { ButtonLink } from '@/components/button-link';
import { formatDhakaLong } from '@/lib/time';

interface Props {
  phase: EventPhase;
  slug: string;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  availableTotal: number;
  /** ADR-055: never say how many are left; "closing soon" instead. */
  hideAvailability?: boolean;
  facebookUrl: string | null;
  now: Date;
  /** A listed-only event's ticket page and its site's name (ADR-098). */
  ticketSite?: { url: string; host: string } | null;
  /**
   * The line under the button. Off in the phone's sticky bar, which must stay
   * a slim strip (V1b). The page still says it elsewhere: the close time in
   * the PhaseNotice and the title band's chip, the ticket site in the panel's
   * footer.
   */
  withNote?: boolean;
}

const disabled =
  'flex h-13 w-full items-center justify-center rounded-lg border border-border bg-secondary text-[17px] font-semibold text-muted-foreground';

/**
 * A2 CTA per phase. A disabled CTA always states the reason ("Opens in 4
 * days"), never a dead "Register". Under 48h it carries the remaining count —
 * pressure comes from real numbers, not colour.
 */
export function EventCta({
  phase,
  slug,
  registrationOpensAt,
  registrationClosesAt,
  availableTotal,
  hideAvailability = false,
  facebookUrl,
  now,
  ticketSite = null,
  withNote = true,
}: Props) {
  const t = useTranslations('cta');
  const hero = useTranslations('hero');
  const locale = useLocale();
  const inDhaka = (date: Date) => hero('inDhaka', { when: formatDhakaLong(date, locale) });
  const note = (text: string) =>
    withNote ? (
      <p className="text-center text-[13px] leading-snug text-muted-foreground tabular lg:text-left">
        {text}
      </p>
    ) : null;
  const secondary = (href: string, label: string, external = false) => (
    <ButtonLink
      href={external ? href : localisedPath(href, locale)}
      variant="secondary"
      className="w-full border-control hover:border-accent-ink"
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      {label}
    </ButtonLink>
  );

  switch (phase) {
    case 'open':
    case 'closing_soon':
      return (
        <>
          <ButtonLink
            href={localisedPath(`/events/${slug}/register`, locale)}
            variant="cta"
            size="lg"
            className="w-full"
          >
            {phase !== 'closing_soon'
              ? t('register')
              : hideAvailability
                ? t('registerClosingSoon')
                : t('registerLeft', {
                    count: availableTotal,
                    n: plainDigits(availableTotal, locale),
                  })}
          </ButtonLink>
          {registrationClosesAt
            ? note(
                phase === 'closing_soon'
                  ? t('closesShort', { when: inDhaka(registrationClosesAt) })
                  : t('closesLong', { when: inDhaka(registrationClosesAt) }),
              )
            : null}
        </>
      );
    case 'not_open': {
      const days = registrationOpensAt ? differenceInCalendarDays(registrationOpensAt, now) : null;
      return (
        <>
          <div className={disabled} aria-disabled="true">
            {days === null
              ? t('dateTba')
              : days <= 0
                ? t('opensToday')
                : t('opensIn', { count: days, n: plainDigits(days, locale) })}
          </div>
          {facebookUrl ? secondary(facebookUrl, t('remindFacebook'), true) : null}
        </>
      );
    }
    case 'sold_out':
      return (
        <>
          <div className={disabled} aria-disabled="true">
            {t('soldOut')}
          </div>
          {facebookUrl ? secondary(facebookUrl, t('nextShow'), true) : null}
        </>
      );
    case 'closed':
      return (
        <div className={disabled} aria-disabled="true">
          {t('closed')}
        </div>
      );
    case 'past':
      return secondary('/', t('seeUpcoming'));
    case 'listed':
      // ADR-098: the only action is the organizer's ticket page, named so
      // the buyer knows they are leaving. `noopener` without `noreferrer`:
      // the ticket site may see the visit came from here, nothing more.
      if (!ticketSite) return null;
      return (
        <>
          <ButtonLink
            href={ticketSite.url}
            variant="cta"
            size="lg"
            className="w-full"
            target="_blank"
            rel="noopener"
            data-testid="external-tickets"
          >
            {t('ticketsOn', { site: ticketSite.host })}
            <span aria-hidden="true">↗</span>
            <span className="sr-only">{t('newTab', { site: ticketSite.host })}</span>
          </ButtonLink>
          {note(t('listedNote', { site: ticketSite.host }))}
        </>
      );
  }
}
