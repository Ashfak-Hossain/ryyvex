import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

/**
 * V1d-2 (ADR-100): the one status callout of the buyer flow — phase notices,
 * "You're in", "Already sent the money?", a rejection reason, a form's error
 * banner. Status colours only (the dark `*-tint` / `*-ink` / `*-border`
 * tokens): never the accent and never an event's colour, so a warning never
 * reads as a button and no event can recolour a message.
 *
 * `role` is opt-in: a notice that appears after the buyer acts (a save, a
 * sent link, a phase message) passes `status`; error banners pass `alert`
 * (the e2e specs and screen readers find them by it). A notice that is just
 * part of the page, like the order's frames, has none, so it isn't read out
 * as a live update. The rest of the props reach the div,
 * so a form can pass `ref` and `tabIndex={-1}` to move focus onto it.
 */
const TONES: Record<NoticeTone, { box: string; bar: string }> = {
  info: { box: 'border-info-border bg-info-tint text-info-ink', bar: 'bg-info' },
  success: { box: 'border-success-border bg-success-tint text-success-ink', bar: 'bg-success' },
  warning: { box: 'border-warning-border bg-warning-tint text-warning-ink', bar: 'bg-warning' },
  danger: {
    box: 'border-danger-border bg-destructive-tint text-danger-ink',
    bar: 'bg-destructive',
  },
  neutral: {
    box: 'border-neutral-border bg-secondary text-foreground',
    bar: 'bg-muted-foreground',
  },
};

type Props = Omit<ComponentProps<'div'>, 'title'> & {
  tone: NoticeTone;
  title?: ReactNode;
  /** `h2` when the notice heads a section of the page (the order's frames). */
  titleAs?: 'p' | 'h2';
  role?: 'status' | 'alert';
};

export function Notice({ tone, title, titleAs = 'p', role, className, children, ...rest }: Props) {
  const { box, bar } = TONES[tone];
  const Title = titleAs;
  return (
    <div
      role={role}
      data-tone={tone}
      className={cn(
        'flex gap-3 rounded-2xl border px-4 py-3.5 outline-none lg:px-5',
        box,
        className,
      )}
      {...rest}
    >
      <div aria-hidden="true" className={cn('w-1.25 shrink-0 self-stretch rounded-[3px]', bar)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? (
          <Title
            data-slot="title"
            className={cn(
              'font-semibold',
              titleAs === 'h2' ? 'font-heading text-xl leading-snug' : 'text-[15px]',
            )}
          >
            {title}
          </Title>
        ) : null}
        <div className="text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
