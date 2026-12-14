import { BrandMark } from '@/components/brand';
import { cn } from '@/lib/utils';

/** The night band's cover frame (V1c): 16:10, as on the event page's title band, radius 16. */
export const bandCover = 'aspect-16/10 w-full rounded-2xl border border-border bg-surface-raised';

/**
 * The band cover's rendered width, for next/image's `sizes` (ADR-033). The
 * box is the 5fr column of a 6fr/5fr grid inside max-w-360 (1440) with 64px
 * gutters and a 64px gap: about 560px at the cap, ~40vw from lg, full width
 * on phones. A 1200x630 cover cropped into the 16:10 box (object-cover)
 * fills its height, so it is drawn ~1.19x the box's width: 670px, 48vw, 120vw.
 */
export const BAND_COVER_SIZES = '(min-width: 1440px) 670px, (min-width: 1024px) 48vw, 120vw';

/**
 * What stands in for a cover on the dormant band when there is no past
 * show to point at. The brand mark keeps the frame from reading as a broken
 * image. Decorative only. It is the band's poster (`data-hero-poster`), so
 * the rings centre behind it and not behind the text.
 */
export function CoverPlaceholder({ className }: { className?: string }) {
  return (
    <div
      data-testid="cover-placeholder"
      data-hero-poster=""
      aria-hidden="true"
      className={cn(bandCover, 'flex items-center justify-center', className)}
    >
      <BrandMark className="size-32" height={128} />
    </div>
  );
}
