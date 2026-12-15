import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * V1b: one titled card in the event page's main column (About, Good to know,
 * Event details, Sponsors). A card is rendered only when it has something to
 * say: the page decides, and the empty ones (Gallery, Schedule, What's
 * included) wait for the slices that fill them (P1–P4). `reveal` rises it in
 * on scroll where the browser can do that in CSS; elsewhere it is simply there.
 */
export function SectionCard({
  id,
  title,
  children,
  className,
}: {
  /** Heading id, for aria-labelledby. */
  id: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'reveal flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:p-7',
        className,
      )}
    >
      <h2 id={id} className="font-heading text-[20px] leading-tight font-bold lg:text-[22px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A ticked line, as in the canvas's "Event rules" card. */
export function TickList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3 text-[15px] leading-relaxed lg:text-base">
          <span
            aria-hidden="true"
            className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-tint text-[11px] font-bold text-success-ink"
          >
            ✓
          </span>
          <span className="min-w-0 text-pretty">{item}</span>
        </li>
      ))}
    </ul>
  );
}
