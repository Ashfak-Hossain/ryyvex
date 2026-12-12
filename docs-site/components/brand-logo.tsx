import { BANNER } from '@/lib/brand.generated';

/**
 * The app's banner logo (docs/BRAND.md, ADR-097): the client's PNG, a copy
 * written by `pnpm brand:assets`. A black tile on both themes. Decorative:
 * the nav link names it.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static export: no image optimizer.
    <img
      src={BANNER.src}
      width={BANNER.width}
      height={BANNER.height}
      alt=""
      className={className}
    />
  );
}
