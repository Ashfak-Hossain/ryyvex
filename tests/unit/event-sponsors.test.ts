import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PublicSponsor } from '@/server/services/sponsors.service';
import { EventSponsors } from '@/app/(measured)/events/[slug]/event-sponsors';

/** ADR-101: the event page's Sponsors card, from the event's own links. */

const sponsor = (over: Partial<PublicSponsor> = {}): PublicSponsor => ({
  id: 'sp-nodi',
  name: 'Nodi Coffee',
  websiteUrl: 'https://nodi.example',
  level: 'partner',
  tileTone: 'light',
  logoUrl: 'https://cdn.test/sponsors/sp-nodi/logo-a.svg',
  logoWidth: 300,
  logoHeight: 100,
  ...over,
});

const card = (sponsors: PublicSponsor[]) =>
  renderToStaticMarkup(createElement(EventSponsors, { sponsors }));

/** The markup between a group's heading and the next group (or the end). */
const group = (out: string, heading: string) => {
  const start = out.indexOf(`>${heading}</h3>`);
  if (start < 0) throw new Error(`no group ${heading}`);
  const next = out.indexOf('</h3>', start + heading.length + 6);
  return out.slice(start, next < 0 ? undefined : next);
};

describe('EventSponsors (ADR-101)', () => {
  it('renders nothing with no linked sponsor: no empty card, no heading', () => {
    expect(card([])).toBe('');
  });

  it('a titled card, partners then supporters, each in the order given', () => {
    const out = card([
      sponsor({ id: 'a', name: 'Alpha' }),
      sponsor({ id: 'b', name: 'Beta' }),
      sponsor({ id: 'c', name: 'Gamma', level: 'supporter' }),
    ]);
    expect(out).toContain('aria-labelledby="sponsors-heading"');
    expect(out).toMatch(/<h2 id="sponsors-heading"[^>]*>Sponsors<\/h2>/);
    const partners = group(out, 'Partners');
    expect(partners.indexOf('Alpha')).toBeLessThan(partners.indexOf('Beta'));
    expect(partners).not.toContain('Gamma');
    expect(group(out, 'Supporters')).toContain('Gamma');
  });

  it('only the groups that have sponsors get a heading', () => {
    const out = card([sponsor({ level: 'supporter' })]);
    expect(out).toContain('>Supporters</h3>');
    expect(out).not.toContain('>Partners</h3>');
  });

  it('a site-wide presenting partner linked here is drawn as a partner, not the wide card', () => {
    const out = card([sponsor({ id: 'p', name: 'Kolorob Audio', level: 'presenting' })]);
    expect(group(out, 'Partners')).toContain('Kolorob Audio');
    expect(out).not.toContain('Presenting partner');
  });
});
