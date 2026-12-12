import Image from 'next/image';
import { bannerWidth } from '@/lib/brand/marks';
import { cn } from '@/lib/utils';
import badge from '@/lib/brand/images/badge.png';
import banner from '@/lib/brand/images/banner.png';

/**
 * The brand on the web (docs/BRAND.md, ADR-097): the client's PNG, a black
 * tile on any background. Decorative by default: the surrounding link or
 * heading names it. Pass `title` where the logo is the only label.
 */
interface Props {
  className?: string;
  /** The tallest it is shown, in CSS px: sizes the srcset, not the box. */
  height: number;
  title?: string;
}

/** The banner, the word and its swoosh, for every horizontal place. */
export function BrandLogo({ className, height, title }: Props) {
  return (
    <Image
      src={banner}
      alt={title ?? ''}
      width={bannerWidth(height)}
      height={height}
      // Small, and in the header above the fold on most pages it is on.
      loading="eager"
      className={cn('w-auto rounded-md', className)}
    />
  );
}

/** The badge, cut to its ring, for square places (a missing cover). */
export function BrandMark({ className, height, title }: Props) {
  return (
    <Image
      src={badge}
      alt={title ?? ''}
      width={height}
      height={height}
      className={cn('rounded-full', className)}
    />
  );
}
