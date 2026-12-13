'use client';

import Link from '@/i18n/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { PUBLIC_NAV, isPublicNavActive } from '@/lib/public-nav';

/**
 * The two client parts of the header. The public layout persists across
 * navigations, so the server cannot re-render them; everything else in
 * the header stays a server component.
 */

/**
 * The `<header>` itself (ADR-100): glass by default, the plain ground while
 * the page sits at its top. Glass is the default so the server HTML, a page
 * restored mid-scroll before hydration, and a page whose JS never ran all get
 * a header that text can't show through. At the top it is the solid ground,
 * not transparent: the header is sticky, so it is its own stacking context,
 * and the logo's `mix-blend-screen` can only blend with the header's own
 * background. A transparent one would show the logo's black tile.
 *
 * A 1px sentinel at the top of the page tells which: while it is on screen
 * the page has not scrolled. An IntersectionObserver, not a scroll listener,
 * so nothing runs per scroll frame. The height never changes, so nothing
 * below moves.
 */
export function HeaderFrame({ className, children }: { className?: string; children: ReactNode }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const [atTop, setAtTop] = useState(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setAtTop(entry?.isIntersecting ?? false));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div
        ref={sentinel}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 h-px w-px"
      />
      <header data-at-top={atTop ? '' : undefined} className={className}>
        {children}
      </header>
    </>
  );
}

/**
 * The four desktop links (N2). The active underline is an `::after` bar in
 * the accent: an event's colour never reaches it (ADR-100).
 */
export function SiteNavLinks() {
  const pathname = usePathname();
  const t = useTranslations('nav');
  return PUBLIC_NAV.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={isPublicNavActive(item, pathname) ? 'page' : undefined}
      className="relative inline-flex h-11 items-center rounded-[8px] px-3 text-[15px] font-medium text-soft transition-colors after:pointer-events-none after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:after:bg-primary"
    >
      {t(item.key)}
    </Link>
  ));
}
