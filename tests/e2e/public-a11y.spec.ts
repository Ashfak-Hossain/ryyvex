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

const STATIC = ['/', '/events', '/archive', '/faq', '/contact', '/about', '/terms', '/privacy', '/refund', '/orders/find', '/account/sign-in'];

test.describe('colour contrast on the dark site (axe)', () => {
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
      page.getByRole('navigation', { name: /event sections/i }).getByRole('link', { name }).click();
    await tab('Ticket types');
    await page.getByRole('link', { name: /add ticket type/i }).first().click();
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
});
