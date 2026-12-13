/**
 * Listed-only events (ADR-098): shown on Ryyvex, tickets sold elsewhere.
 * `external_ticket_url` being set is the one signal; everything that must
 * behave differently asks `isListed`, never the column directly.
 */

/** Longest external ticket URL the form accepts. */
export const EXTERNAL_TICKET_URL_MAX = 500;

export function isListed(event: { externalTicketUrl: string | null }): boolean {
  return event.externalTicketUrl != null;
}

/**
 * Accepts only an absolute https URL with a host, the same rule as the
 * `events_external_ticket_url_https` CHECK (plus a real parse). Buyers
 * follow it from the event page, so never plain http or a script URL.
 */
export function isValidExternalTicketUrl(value: string): boolean {
  if (value.length > EXTERNAL_TICKET_URL_MAX) return false;
  // The URL parser forgives what the DB CHECK refuses (`HTTPS://`, `https:/x`,
  // `https:\\x`, a leading control character), so the raw text must already
  // be in the CHECK's shape. Otherwise the save fails as an unmapped
  // constraint error.
  if (!value.startsWith('https://') || /[\s\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      isPublicSiteName(url.hostname) &&
      !url.username &&
      !url.password &&
      normalizeExternalTicketUrl(value).length <= EXTERNAL_TICKET_URL_MAX
    );
  } catch {
    return false;
  }
}

/**
 * The page names the host to the buyer ("Get tickets on quicket.com"), so it
 * must read as a site: a dotted name, no trailing dot, not an IP address.
 */
function isPublicSiteName(hostname: string): boolean {
  if (!hostname.includes('.') || hostname.endsWith('.')) return false;
  if (hostname.startsWith('[') || /^[\d.]+$/.test(hostname)) return false;
  return true;
}

/**
 * The one stored form of a valid link: what the browser itself would
 * navigate to (host lowercased and in punycode, path percent-encoded). The
 * link, the JSON-LD and the named host all come from this string.
 */
export function normalizeExternalTicketUrl(value: string): string {
  return new URL(value).href;
}

/**
 * The site a buyer is sent to, as the page names it: "Get tickets on
 * quicket.com". Lowercase, without a leading "www."; the port and path are
 * never shown.
 */
export function ticketSiteHost(externalTicketUrl: string): string {
  try {
    return new URL(externalTicketUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return externalTicketUrl;
  }
}

/** A listed-only event's link and prices, as cards, the hero and the page show them. */
export interface EventListing {
  url: string;
  /** "quicket.com": see ticketSiteHost. */
  host: string;
  /** Lowest listed price in paisa, for "From ৳300"; null when none are listed. Display only. */
  fromPricePaisa: number | null;
}

export function eventListing(
  event: { externalTicketUrl?: string | null },
  rows: readonly { pricePaisa: number }[],
): EventListing | null {
  const url = event.externalTicketUrl;
  if (url == null) return null;
  const prices = rows.map((r) => r.pricePaisa);
  return {
    url,
    host: ticketSiteHost(url),
    fromPricePaisa: prices.length > 0 ? Math.min(...prices) : null,
  };
}
