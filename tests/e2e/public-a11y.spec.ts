import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './test';
import { signInAsAdmin } from './fixtures/admin';

// ADR-100 (V1a): the public site went dark in one step, before every page is
// redesigned. axe's colour checks on every public page, in English and
// Bangla, are what show nothing was left unreadable on the way.
// Requires MinIO (docker compose) for the event's cover.

const COVER = path.join(__dirname, 'fixtures', 'cover.png');

/** Text over the footer art is "incomplete" to axe (a picture behind it), not a violation. */
async function contrastViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withRules(['color-contrast', 'link-in-text-block'])
    // Cloudflare's widget is its own document.
    .exclude('iframe')
    .analyze();
  return result.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} — ${n.failureSummary ?? ''}`),
  );
}

const STATIC = [
  '/',
  '/events',
  '/archive',
  '/faq',
  '/contact',
  '/about',
  '/terms',
  '/privacy',
  '/refund',
  '/orders/find',
  '/account/sign-in',
];

test.describe('colour contrast on the dark site (axe)', () => {
  // The scroll reveals (V1b) fade a card in as it crosses the fold, so a card
  // caught there is half transparent and axe would judge a frame of the
  // animation. Reduced motion shows every card as it ends: the colours.
  test.use({ reducedMotion: 'reduce' });

  for (const locale of ['', '/bn']) {
    test(`static pages${locale || ' (en)'}`, async ({ page }) => {
      const found: string[] = [];
      for (const route of STATIC) {
        await page.goto(`${locale}${route === '/' && locale ? '' : route}`);
        found.push(...(await contrastViolations(page)).map((v) => `${locale}${route}: ${v}`));
      }
      expect(found).toEqual([]);
    });
  }

  test('an event page, its register form and the order it makes', async ({ page }) => {
    await signInAsAdmin(page);
    const title = `Contrast ${Date.now()}`;
    await page.goto('/admin/events/new');
    await page.getByLabel('Title', { exact: true }).fill(title);
    await page.getByLabel('Venue', { exact: true }).fill('ICCB Hall 4, Dhaka');
    await page.getByLabel(/^Starts at/).fill('2030-10-01T19:00');
    await page.getByLabel(/^Registration opens/).fill('2026-01-01T10:00');
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
    const slug = await page.getByLabel(/^URL slug/).inputValue();
    const tab = (name: string) =>
      page
        .getByRole('navigation', { name: /event sections/i })
        .getByRole('link', { name })
        .click();
    await tab('Ticket types');
    await page
      .getByRole('link', { name: /add ticket type/i })
      .first()
      .click();
    await page.getByLabel('Name', { exact: true }).fill('General');
    await page.getByLabel(/^Price/).fill('1200');
    await page.getByLabel('Quantity', { exact: true }).fill('50');
    await page.getByRole('button', { name: /add ticket type/i }).click();
    await tab('Cover image');
    await page.getByTestId('cover-file').setInputFiles(COVER);
    await expect(page.getByTestId('cover-image')).toBeVisible();
    await tab('Publish');
    await page.getByRole('button', { name: /^publish$/i }).click();
    await expect(page.getByTestId('event-status')).toHaveText('published');

    const found: string[] = [];
    for (const locale of ['', '/bn']) {
      await page.goto(`${locale}/events/${slug}`);
      found.push(...(await contrastViolations(page)).map((v) => `${locale}/events/${slug}: ${v}`));
      await page.goto(`${locale}/events/${slug}/register`);
      found.push(...(await contrastViolations(page)).map((v) => `${locale}/register: ${v}`));
    }

    await page.goto(`/events/${slug}/register`);
    await page.getByRole('radio', { name: /general/i }).check();
    await page.getByLabel('Full name').fill('Nusrat Jahan');
    await page.getByLabel('Email address').fill('nusrat.contrast@example.com');
    await page.getByLabel('Mobile number').fill('1712345678');
    await page.getByLabel(/I agree to the terms/).check();
    await page.getByRole('button', { name: /continue to payment/i }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    found.push(...(await contrastViolations(page)).map((v) => `order: ${v}`));

    expect(found).toEqual([]);
  });

  // V1b: the event page's other two faces. A listed event links out from its
  // panel (ADR-098); a past one is grey, with no panel to act on.
  test('a listed event page and a past one, in English and Bangla', async ({ page }) => {
    await signInAsAdmin(page);
    const stamp = Date.now();
    const tab = (name: string) =>
      page
        .getByRole('navigation', { name: /event sections/i })
        .getByRole('link', { name })
        .click();

    await page.goto('/admin/events/new');
    await page.getByLabel('Title', { exact: true }).fill(`Contrast Listed ${stamp}`);
    await page
      .getByLabel('Venue', { exact: true })
      .fill('Australian International School, 300 Feet');
    await page.getByLabel(/^Starts at/).fill('2030-12-18T17:30');
    await page.getByLabel(/tickets sold elsewhere/i).check();
    await page.getByLabel('Ticket page link').fill('https://www.quicket.com/events/e2e-contrast');
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
    const listed = await page.getByLabel(/^URL slug/).inputValue();
    await tab('Ticket types');
    await page
      .getByRole('link', { name: /add ticket type/i })
      .first()
      .click();
    await page.getByLabel('Name', { exact: true }).fill('Standing');
    await page.getByLabel(/^Price/).fill('300');
    await page.getByRole('button', { name: /add ticket type/i }).click();
    await expect(page).toHaveURL(/tab=ticket-types$/);
    await tab('Cover image');
    await page.getByTestId('cover-file').setInputFiles(COVER);
    await expect(page.getByTestId('cover-image')).toBeVisible();
    await tab('Publish');
    await page.getByRole('button', { name: /^publish$/i }).click();
    await expect(page.getByTestId('event-status')).toHaveText('published');

    await page.goto('/admin/events/new');
    await page.getByLabel('Title', { exact: true }).fill(`Contrast Past ${stamp}`);
    await page.getByLabel('Venue', { exact: true }).fill('ICCB Hall 4, Dhaka');
    await page.getByLabel(/^Starts at/).fill('2020-01-01T19:00');
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
    const past = await page.getByLabel(/^URL slug/).inputValue();
    await tab('Cover image');
    await page.getByTestId('cover-file').setInputFiles(COVER);
    await expect(page.getByTestId('cover-image')).toBeVisible();
    await tab('Publish');
    await page.getByRole('button', { name: /^archive$/i }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /archive event/i })
      .click();
    await expect(page.getByTestId('event-status')).toHaveText('archived');

    const found: string[] = [];
    for (const locale of ['', '/bn']) {
      for (const slug of [listed, past]) {
        await page.goto(`${locale}/events/${slug}`);
        found.push(
          ...(await contrastViolations(page)).map((v) => `${locale}/events/${slug}: ${v}`),
        );
      }
    }
    expect(found).toEqual([]);
  });
});
