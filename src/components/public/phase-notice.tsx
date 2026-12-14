import { useLocale, useTranslations } from 'next-intl';
import { groupDigits, plainDigits } from '@/server/lib/digits';
import type { EventPhase } from '@/server/lib/event-phase';
import { REGISTRATION_OPENS_DAYS_BEFORE } from '@/server/lib/registration-window';
import { REGISTRATION_CLOSES_DAYS_BEFORE } from '@/content/site';
import { formatDhakaLong } from '@/lib/time';
import { Notice, type NoticeTone } from './notice';

interface Props {
  phase: EventPhase;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  now: Date;
}

/**
 * A2 top notice — the block above the title that explains the state. Only
 * rendered for not_open / closing_soon / sold_out / closed; open and past
 * need no explanation up top.
 */
export function PhaseNotice({ phase, registrationOpensAt, registrationClosesAt, now }: Props) {
  const t = useTranslations('notice');
  const hero = useTranslations('hero');
  const locale = useLocale();
  const inDhaka = (date: Date) => hero('inDhaka', { when: formatDhakaLong(date, locale) });
  const box = (tone: NoticeTone, title: React.ReactNode, body: string) => (
    <Notice tone={tone} role="status" title={title}>
      {body}
    </Notice>
  );

  switch (phase) {
    case 'not_open':
      return box(
        'info',
        registrationOpensAt ? t('opens', { when: inDhaka(registrationOpensAt) }) : t('opensSoon'),
        t('opensBody', { days: groupDigits(REGISTRATION_OPENS_DAYS_BEFORE, locale) }),
      );
    case 'closing_soon': {
      const ms = registrationClosesAt ? registrationClosesAt.getTime() - now.getTime() : 0;
      const h = Math.floor(ms / 3_600_000);
      const m = Math.floor((ms % 3_600_000) / 60_000);
      return box(
        'warning',
        <>
          {t('closesIn')}{' '}
          <span className="font-mono font-medium tabular">
            {t('hoursMinutes', { h: plainDigits(h, locale), m: plainDigits(m, locale) })}
          </span>
        </>,
        t('closesBody', {
          when: hero('inDhaka', {
            when: registrationClosesAt ? formatDhakaLong(registrationClosesAt, locale) : '',
          }),
        }),
      );
    }
    case 'sold_out':
      return box('neutral', t('soldOut'), t('soldOutBody'));
    case 'closed':
      return box(
        'neutral',
        registrationClosesAt ? t('closedAt', { when: inDhaka(registrationClosesAt) }) : t('closed'),
        t('closedBody', { days: groupDigits(REGISTRATION_CLOSES_DAYS_BEFORE, locale) }),
      );
    default:
      return null;
  }
}
