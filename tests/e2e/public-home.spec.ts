import path from 'node:path';
import { expect, test, type Page } from './test';
import { signInAsAdmin } from './fixtures/admin';

// Requires MinIO (docker compose).
const COVER = path.join(__dirname, 'fixtures', 'cover.png');
const HOME_TITLE = 'Ryyvex · Live events and tickets in Dhaka';
const SITE = (
  process.env.SITE_URL ??
  process.env.BETTER_AUTH_URL ??
  'http://localhost:3000'
).replace(/\/+$/, '');

async function openTab(page: Page, name: 'Details' | 'Cover image' | 'Ticket types' | 'Publish') {
  await page
    .getByRole('navigation', { name: /event sections/i })
    .getByRole('link', { name })
    .click();
}

/** datetime-local value in Dhaka wall time for `date`. */
function dhakaInput(date: Date): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(' ', 'T');
}

test.describe('home page (A1)', () => {
  test('the soonest published event is the hero with a live "Get tickets" CTA', async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const title = `Home Hero ${Date.now()}`;
    const now = Date.now();
    // Starts in two hours: sooner than anything else a shared dev/e2e DB is
    // likely to hold, so it is the hero; closing within 48 h so the chip
    // reads "Closing soon". A leftover from a crashed run expires by itself.
    const startsAt = new Date(now + 2 * 3_600_000);
    const closesAt = new Date(now + 1 * 3_600_000);

    await page.goto('/admin/events/new');
    await page.getByLabel('Title', { exact: true }).fill(title);
    await page.getByLabel('Venue', { exact: true }).fill('Gulshan Society Hall');
    await page.getByLabel(/^Starts at/).fill(dhakaInput(startsAt));
    await page.getByLabel(/^Registration opens/).fill('2026-01-01T10:00');
    await page.getByLabel(/^Registration closes/).fill(dhakaInput(closesAt));
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
    const slug = await page.getByLabel(/^URL slug/).inputValue();
    const editUrl = page.url();

    await openTab(page, 'Ticket types');
    await page
      .getByRole('link', { name: /add ticket type/i })
      .first()
      .click();
    await page.getByLabel('Name', { exact: true }).fill('General');
    await page.getByLabel(/^Price/).fill('600');
    await page.getByLabel('Quantity', { exact: true }).fill('120');
    await page.getByRole('button', { name: /add ticket type/i }).click();
    await expect(page).toHaveURL(/tab=ticket-types$/);

    await openTab(page, 'Cover image');
    await page.getByTestId('cover-file').setInputFiles(COVER);
    await expect(page.getByTestId('cover-image')).toBeVisible();

    await openTab(page, 'Publish');
    await page.getByRole('button', { name: /^publish$/i }).click();
    await expect(page.getByTestId('event-status')).toHaveText('published');

    try {
      await page.goto('/');
      const hero = page.getByTestId('home-hero');
      await expect(hero).toHaveAttribute('data-phase', 'closing_soon');
      await expect(hero.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(hero.getByText('Gulshan Society Hall')).toBeVisible();
      // Case-insensitive substring: the price line reads "From ৳600.00".
      await expect(hero.getByText('from ৳600.00')).toBeVisible();
      // exact: the phase sentence also starts with "Closing soon."
      await expect(hero.getByText('Closing soon', { exact: true })).toBeVisible();
      // The countdown hydrates and names itself to the minute (the close is < 1 h away).
      await expect(hero.getByRole('timer')).toHaveAttribute(
        'aria-label',
        /^Registration closes in 0 days, 0 hours, \d+ minutes?$/,
      );
      await expect(hero.getByTestId('hero-cover')).toBeVisible();
      // V1c: the poster box is 16:10 and its size is set before the cover
      // arrives, so nothing moves; the stub carries the price and the phase.
      const poster = hero.locator('[data-hero-poster]');
      const box = await poster.boundingBox();
      expect((box?.width ?? 0) / (box?.height ?? 1)).toBeCloseTo(1.6, 1);
      await expect(hero.getByTestId('ticket-stub')).toContainText('From ৳600.00');
      await expect(hero.getByTestId('ticket-stub')).toContainText('Closing soon');
      await expect(hero.getByRole('link', { name: /get tickets/i })).toHaveAttribute(
        'href',
        `/events/${slug}/register`,
      );
      await expect(hero.getByRole('link', { name: /event details/i })).toHaveAttribute(
        'href',
        `/events/${slug}`,
      );
      await expect(page.getByTestId('home-dormant')).toHaveCount(0);

      // "How it works" is always there.
      await expect(page.getByRole('heading', { name: 'Pay by bKash' })).toBeVisible();

      // Share preview of the home page names the next event and uses its cover.
      const meta = (p: string) =>
        page.locator(`head meta[property="${p}"]`).getAttribute('content');
      // ADR-042: the home title says what the site is.
      expect(await meta('og:title')).toBe(HOME_TITLE);
      expect(await meta('og:url')).toBe(SITE);
      expect(await meta('og:description')).toContain(`Next: ${title}`);
      expect(await meta('og:image')).toMatch(/\/cover-.+\.png$/);
      await expect(page).toHaveTitle(HOME_TITLE);

      // On a phone the poster is on top, the page never scrolls sideways,
      // and the poster box still has its size before the cover arrives.
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto('/');
        const phoneHero = page.getByTestId('home-hero');
        const posterTop = await phoneHero
          .locator('[data-hero-poster]')
          .evaluate((el) => el.getBoundingClientRect().top);
        const titleTop = await phoneHero
          .getByRole('heading', { level: 1 })
          .evaluate((el) => el.getBoundingClientRect().top);
        expect(posterTop).toBeLessThan(titleTop);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
        ).toBe(true);
      }
    } finally {
      // Unpublish so a re-run's event (a few minutes later) is the hero next time.
      await page.goto(`${editUrl}?tab=publish`);
      await page.getByRole('button', { name: /^unpublish$/i }).click();
      await expect(page.getByTestId('event-status')).toHaveText('draft');
    }
  });
});

// V1c: the rings behind the home hero (and the dormant band, which has them
// too, so these hold whatever the shared database holds). Only the rings
// call ellipse() on a canvas, so counting those calls shows whether their
// loop runs.
test.describe('home hero rings (ADR-100)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __rings: number };
      w.__rings = 0;
      const ellipse = CanvasRenderingContext2D.prototype.ellipse;
      CanvasRenderingContext2D.prototype.ellipse = function (
        this: CanvasRenderingContext2D,
        ...args: Parameters<typeof ellipse>
      ) {
        w.__rings += 1;
        return ellipse.apply(this, args);
      };
    });
  });
  const rings = (page: Page) =>
    page.evaluate(() => (window as unknown as { __rings: number }).__rings);
  /** Ellipses drawn over `ms`, after letting a frame already queued finish. */
  async function ringsOver(page: Page, ms: number) {
    await page.waitForTimeout(100);
    const before = await rings(page);
    await page.waitForTimeout(ms);
    return (await rings(page)) - before;
  }

  test('are hidden from the tree, run while seen, stop off screen and in a hidden tab', async ({
    page,
  }) => {
    await page.goto('/');
    const canvas = page.getByTestId('hero-rings');
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveAttribute('data-rings', 'running');
    expect(await ringsOver(page, 400)).toBeGreaterThan(0);

    // Scrolled well past the hero: nothing drawn.
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    expect(await ringsOver(page, 400)).toBe(0);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    expect(await ringsOver(page, 400)).toBeGreaterThan(0);

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await ringsOver(page, 400)).toBe(0);
  });

  test('under reduced motion they are one still frame, and nothing on the hero moves', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const canvas = page.getByTestId('hero-rings');
    await expect(canvas).toHaveAttribute('data-rings', 'still');
    // The still frame was drawn…
    await expect.poll(() => rings(page)).toBeGreaterThan(0);
    // …and nothing after it, even while scrolling.
    await page.mouse.wheel(0, 200);
    expect(await ringsOver(page, 400)).toBe(0);
    expect(
      await page.evaluate(
        () => document.getAnimations().filter((a) => a.playState === 'running').length,
      ),
    ).toBe(0);
  });

  test('turning reduced motion on mid-visit stops them at once', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('hero-rings')).toHaveAttribute('data-rings', 'running');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByTestId('hero-rings')).toHaveAttribute('data-rings', 'still');
    expect(await ringsOver(page, 400)).toBe(0);
  });

  test('without JavaScript every word is there and the canvas stays empty', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    try {
      await page.goto('/');
      const band = page.getByTestId('home-hero').or(page.getByTestId('home-dormant'));
      await expect(band.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByTestId('hero-rings')).not.toHaveAttribute('data-rings');
    } finally {
      await context.close();
    }
  });
});
