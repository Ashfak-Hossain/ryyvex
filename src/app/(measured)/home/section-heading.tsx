import type { ReactNode } from 'react';

/**
 * N9 section rhythm for the home page's light sections: 96px above each
 * (64 on phones), a 1312px column with 64/16px gutters. The page closes
 * with one spacer of the same height, so sections carry top padding only.
 */
export const homeSection = 'px-4 pt-16 lg:px-16 lg:pt-24';
export const homeColumn = 'mx-auto w-full max-w-328';

/** V1c h2: Archivo 44/30, extra bold (the V0 canvas). The base layer's semibold and -0.01em are overridden. */
export const sectionTitle =
  'font-heading text-[30px] leading-[1.05] font-extrabold tracking-[-0.02em] lg:text-[44px]';

/**
 * A section's text link ("All upcoming events (5) →"): accent text, 44px
 * tall. It stands alone at the end of a heading row, never inside a
 * sentence, so the colour and the arrow mark it; the underline comes on hover.
 */
export const sectionLink =
  'inline-flex min-h-11 items-center text-base font-semibold text-accent-ink underline-offset-4 hover:underline';

/** Section title with an optional link at the end of the row (wraps under it on phones). */
export function SectionHeading({
  id,
  children,
  aside,
}: {
  id: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <h2 id={id} className={sectionTitle}>
        {children}
      </h2>
      {aside}
    </div>
  );
}
