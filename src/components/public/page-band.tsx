import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * V1d (ADR-100): the title band at the top of every public page that is not
 * an event: night with the brand's violet glow (`.brand-band`), never an
 * event's colour, which belongs to the hero and the event's own band. The
 * same band /events opened with in V1c, so the pages read as one site.
 *
 * Static by design: the help pages are cached at the edge for everyone, so
 * nothing here may depend on the request.
 */
export function PageBand({
  eyebrow,
  title,
  lead,
  top,
  meta,
  width = 'wide',
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  /** Above the eyebrow: the policies' Terms · Privacy · Refunds switcher. */
  top?: ReactNode;
  /** Under the lead: "Last updated …". */
  meta?: ReactNode;
  /** `wide` lines up with /events and the home page; `help` with the help column. */
  width?: 'wide' | 'help';
  className?: string;
}) {
  return (
    <header className={cn('brand-band text-foreground', className)}>
      <div
        className={cn(
          'mx-auto flex w-full flex-col gap-3 px-4 py-10 lg:gap-4 lg:px-16 lg:py-16 print:p-0 print:pb-4',
          width === 'wide' ? 'max-w-360' : 'max-w-278',
        )}
      >
        {top}
        <p className="text-[13px] font-semibold tracking-[0.14em] text-accent-ink uppercase">
          {eyebrow}
        </p>
        <h1 className="hero-rise font-heading text-[36px] leading-[1.04] font-extrabold tracking-[-0.025em] text-balance lg:text-[52px]">
          {title}
        </h1>
        {lead ? (
          <p className="max-w-170 text-[15px] leading-relaxed text-pretty text-soft lg:text-[17px]">
            {lead}
          </p>
        ) : null}
        {meta}
      </div>
    </header>
  );
}
