import type { MetadataRoute } from 'next';
import { APP_ICONS } from '@/lib/brand/marks';
import { BRAND_DARK, BRAND_LIGHT } from '@/lib/brand/og';
import { HOME_TAGLINE, SITE_NAME } from '@/lib/seo';

// ADR-042: name, colours and icon for "Add to Home Screen" and browsers. Not
// an app: the door scanner has its own service worker (ADR-035).
export default function manifest(): MetadataRoute.Manifest {
  const { any, maskable, apple } = APP_ICONS;
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: HOME_TAGLINE,
    start_url: '/',
    display: 'browser',
    background_color: BRAND_LIGHT,
    theme_color: BRAND_DARK,
    icons: [
      { src: any.url, sizes: `${any.size}x${any.size}`, type: 'image/png', purpose: 'any' },
      // ADR-097: the badge's ring runs to the edge, so launchers that crop
      // to a circle get a copy with the badge inside the 40% safe circle.
      {
        src: maskable.url,
        sizes: `${maskable.size}x${maskable.size}`,
        type: 'image/png',
        purpose: 'maskable',
      },
      { src: apple.url, sizes: `${apple.size}x${apple.size}`, type: 'image/png' },
    ],
  };
}
