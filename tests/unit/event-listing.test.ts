import { describe, expect, it } from 'vitest';
import {
  EXTERNAL_TICKET_URL_MAX,
  eventListing,
  isListed,
  isValidExternalTicketUrl,
  normalizeExternalTicketUrl,
  ticketSiteHost,
} from '@/server/lib/event-listing';

const QUICKET = 'https://www.quicket.com.bd/events/khar-14';

describe('isListed (ADR-098)', () => {
  it('is set by the external ticket link alone', () => {
    expect(isListed({ externalTicketUrl: QUICKET })).toBe(true);
    expect(isListed({ externalTicketUrl: null })).toBe(false);
  });
});

describe('isValidExternalTicketUrl', () => {
  it('accepts an absolute https link', () => {
    expect(isValidExternalTicketUrl(QUICKET)).toBe(true);
    expect(isValidExternalTicketUrl('https://tickets.example.com:8443/e?id=1#top')).toBe(true);
  });

  it.each([
    ['plain http', 'http://quicket.com.bd/e/1'],
    ['a script URL', 'javascript:alert(1)'],
    ['a data URL', 'data:text/html,<p>hi</p>'],
    ['no scheme', 'quicket.com.bd/e/1'],
    ['a relative path', '/events/khar-14'],
    ['credentials in the URL', 'https://user:pass@quicket.com.bd/e/1'],
    ['a space inside', 'https://quicket.com.bd/e/khar 14'],
    ['empty', ''],
    // The URL parser forgives these; the DB CHECK does not (security review).
    ['an uppercase scheme', 'HTTPS://quicket.com.bd/e/1'],
    ['one slash', 'https:/quicket.com.bd/e/1'],
    ['no slashes', 'https:quicket.com.bd/e/1'],
    ['backslashes', 'https:\\\\quicket.com.bd/e/1'],
    ['a leading control character', '\u0001https://quicket.com.bd/e/1'],
    ['a control character inside', 'https://quicket.com.bd/e/\u0007'],
    // The page names the host to the buyer, so it must read as a site.
    ['an IPv4 host', 'https://127.0.0.1/e/1'],
    ['an IPv6 host', 'https://[::1]/e/1'],
    ['an undotted host', 'https://localhost/e/1'],
    ['a trailing dot', 'https://quicket.com./e/1'],
  ])('refuses %s', (_why, value) => {
    expect(isValidExternalTicketUrl(value)).toBe(false);
  });

  it('refuses one character over the limit, accepts exactly the limit', () => {
    const base = 'https://q.co/';
    const exact = base + 'a'.repeat(EXTERNAL_TICKET_URL_MAX - base.length);
    expect(isValidExternalTicketUrl(exact)).toBe(true);
    expect(isValidExternalTicketUrl(`${exact}a`)).toBe(false);
  });
});

describe('normalizeExternalTicketUrl', () => {
  it('gives the href the browser would follow, which the DB CHECK accepts', () => {
    expect(normalizeExternalTicketUrl('https://WWW.Quicket.com.bd')).toBe(
      'https://www.quicket.com.bd/',
    );
    expect(normalizeExternalTicketUrl('https://quicket.com.bd/e/খার')).toBe(
      'https://quicket.com.bd/e/%E0%A6%96%E0%A6%BE%E0%A6%B0',
    );
    for (const v of [QUICKET, 'https://Tickets.Example.com:8443/e?id=1#top']) {
      expect(normalizeExternalTicketUrl(v)).toMatch(/^https:\/\/\S+$/);
      expect(isValidExternalTicketUrl(normalizeExternalTicketUrl(v))).toBe(true);
    }
  });
});

describe('ticketSiteHost', () => {
  it('names the site without www., port or path, in lowercase', () => {
    expect(ticketSiteHost(QUICKET)).toBe('quicket.com.bd');
    expect(ticketSiteHost('https://WWW.Quicket.com:8443/e/1')).toBe('quicket.com');
    expect(ticketSiteHost('https://tickets.example.org/x')).toBe('tickets.example.org');
  });
});

describe('eventListing', () => {
  it('is null for an event sold here', () => {
    expect(eventListing({ externalTicketUrl: null }, [{ pricePaisa: 1 }])).toBeNull();
  });

  it('carries the link, the site and the lowest listed price', () => {
    expect(
      eventListing({ externalTicketUrl: QUICKET }, [
        { pricePaisa: 50_000 },
        { pricePaisa: 30_000 },
        { pricePaisa: 70_000 },
      ]),
    ).toEqual({ url: QUICKET, host: 'quicket.com.bd', fromPricePaisa: 30_000 });
  });

  it('has no from-price when no prices are listed', () => {
    expect(eventListing({ externalTicketUrl: QUICKET }, [])?.fromPricePaisa).toBeNull();
  });
});
