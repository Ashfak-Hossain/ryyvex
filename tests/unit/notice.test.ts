import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Notice, type NoticeTone } from '@/components/public/notice';
import { PhaseNotice } from '@/components/public/phase-notice';

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const notice = (props: Omit<Parameters<typeof Notice>[0], 'children'>, body = 'Body text') =>
  html(createElement(Notice, props, body));

const TONES: NoticeTone[] = ['info', 'success', 'warning', 'danger', 'neutral'];

describe('Notice (V1d-2)', () => {
  it.each([
    ['info', 'bg-info-tint', 'text-info-ink'],
    ['success', 'bg-success-tint', 'text-success-ink'],
    ['warning', 'bg-warning-tint', 'text-warning-ink'],
    ['danger', 'bg-destructive-tint', 'text-danger-ink'],
    ['neutral', 'bg-secondary', 'text-foreground'],
  ] as const)('%s draws its own status tokens', (tone, bg, ink) => {
    const out = notice({ tone });
    expect(out).toContain(bg);
    expect(out).toContain(ink);
    expect(out).toContain(`data-tone="${tone}"`);
  });

  // A notice that is part of the page (the order's frames) must not be a
  // live region, or a screen reader reads it out as if it had just changed.
  it('has no role unless asked: status for updates, alert for error banners', () => {
    expect(notice({ tone: 'info' })).not.toContain('role=');
    expect(notice({ tone: 'success', role: 'status' })).toContain('role="status"');
    const alert = notice({ tone: 'danger', role: 'alert' });
    expect(alert).toContain('role="alert"');
    expect(alert).not.toContain('role="status"');
  });

  it('shows a title only when given one, as a heading when it heads a frame', () => {
    expect(notice({ tone: 'info' })).not.toContain('data-slot="title"');
    expect(notice({ tone: 'info', title: 'T' })).toContain('data-slot="title"');
    expect(notice({ tone: 'success', title: 'You’re in' })).toMatch(/<p[^>]*>You’re in<\/p>/);
    expect(notice({ tone: 'success', title: 'You’re in', titleAs: 'h2' })).toMatch(
      /<h2[^>]*>You’re in<\/h2>/,
    );
  });

  it('passes tabIndex and other attributes through, so a form can focus its banner', () => {
    const out = notice({ tone: 'danger', role: 'alert', tabIndex: -1, id: 'trx-banner' });
    expect(out).toContain('tabindex="-1"');
    expect(out).toContain('id="trx-banner"');
  });

  // ADR-100: an event's colour never reaches a message, and a warning never
  // looks like a button.
  it.each(TONES)('%s never takes an event colour or the accent', (tone) => {
    const out = notice({ tone, title: 'T' });
    expect(out).not.toMatch(/--ev-|ev-text|ev-rgb/);
    expect(out).not.toMatch(/\bbg-primary\b|\btext-primary\b|\bbg-cta\b/);
  });
});

describe('PhaseNotice on Notice', () => {
  const now = new Date('2026-10-05T06:00:00Z');
  const phase = (p: Parameters<typeof PhaseNotice>[0]['phase']) =>
    html(
      createElement(PhaseNotice, {
        phase: p,
        registrationOpensAt: new Date('2026-10-17T14:00:00Z'),
        registrationClosesAt: new Date('2026-10-05T10:30:00Z'),
        now,
      }),
    );

  it.each([
    ['not_open', 'info'],
    ['closing_soon', 'warning'],
    ['sold_out', 'neutral'],
    ['closed', 'neutral'],
  ] as const)('%s is a %s status', (p, tone) => {
    const out = phase(p);
    expect(out).toContain('role="status"');
    expect(out).toContain(`data-tone="${tone}"`);
  });

  it('closing soon still counts the hours and minutes left', () => {
    expect(phase('closing_soon')).toContain('4h 30m');
  });

  it('says nothing while registration is open or the event is over', () => {
    expect(phase('open')).toBe('');
    expect(phase('past')).toBe('');
  });
});
