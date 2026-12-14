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

/** Creates and publishes an event with one General ticket type and a cover; returns its slug. */
async function publishEvent(page: Page, title: string) {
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
  return slug;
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
  // Full motion on purpose: the scroll reveals (V1b) only move a card, never
  // fade it, so the frame a reader sees at the fold is the one axe judges.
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
    const slug = await publishEvent(page, `Contrast ${Date.now()}`);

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

  // V1d-2: every buyer-flow page a buyer can reach after the form, on the
  // band and the Notice: checking, issued, the ticket (live and cancelled),
  // rejected, and My orders. Expired has no frame here (no helper lapses a
  // hold yet); the warning tone is the closing-soon PhaseNotice, scanned on
  // the event page's own test.
  test('the buyer flow in each state, in English and Bangla', async ({ page }) => {
    // Two orders, an approval, a cancel, a rejection and a sign-in, each page
    // scanned in two locales: well past the 30 s default on a CI runner.
    test.slow();
    await signInAsAdmin(page);
    const stamp = Date.now();
    const buyer = `flow-${stamp}@example.com`;
    const slug = await publishEvent(page, `Contrast Flow ${stamp}`);
    const found: string[] = [];
    const scan = async (label: string, url: string, locales = ['', '/bn']) => {
      for (const locale of locales) {
        await page.goto(`${locale}${url}`);
        found.push(...(await contrastViolations(page)).map((v) => `${locale}${label}: ${v}`));
      }
    };
    const order = async (name: string, trxId: string) => {
      await page.goto(`/events/${slug}/register`);
      await page.getByRole('radio', { name: /general/i }).check();
      await page.getByLabel('Full name').fill(name);
      await page.getByLabel('Email address').fill(buyer);
      await page.getByLabel('Mobile number').fill('1712345678');
      await page.getByLabel(/I agree to the terms/).check();
      await page.getByRole('button', { name: /continue to payment/i }).click();
      await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
      const url = new URL(page.url()).pathname;
      const ref = page.getByTestId('order-reference');
      await expect(ref).toHaveText(/\S/);
      const reference = (await ref.textContent()) ?? '';
      await page.getByLabel(/transaction id \(trxid\)/i).fill(trxId);
      await page.getByLabel('Number you sent from').fill('1712345678');
      await page.getByRole('button', { name: /i have sent the money/i }).click();
      await expect(page.getByText('Checking payment')).toBeVisible();
      return { url, reference };
    };
    // A bKash trxID is 10 characters: a 2-letter tag, the run's stamp in base
    // 36 (8 chars today), padded in case a short stamp ever comes out.
    const trx = (tag: string) =>
      `${tag}${stamp.toString(36).toUpperCase()}`.slice(0, 10).padEnd(10, 'Z');
    const openInAdmin = async (reference: string) => {
      await page.goto('/admin/verification');
      await page.getByTestId('queue-row').filter({ hasText: reference }).getByRole('link').click();
      await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]{36}$/);
    };

    // Paid and issued.
    const paid = await order('Nusrat Jahan', trx('VA'));
    await scan('checking', paid.url);
    // The brand band heads the order, never the event's colour (ADR-100).
    const band = page.locator('header.brand-band');
    await expect(band).toContainText(paid.reference);
    // No `.event-hue` around it or inside it: that class is what carries
    // `--ev-rgb`, so this fails if an event's colour ever reaches the band.
    expect(
      await band.evaluate(
        (el) => el.closest('.event-hue') === null && el.querySelector('.event-hue') === null,
      ),
    ).toBe(true);
    expect(await band.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(
      /radial-gradient/,
    );
    await openInAdmin(paid.reference);
    await page.getByRole('button', { name: /^approve — /i }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /approve and issue tickets/i })
      .click();
    await expect(page.getByTestId('order-status')).toHaveText('Tickets issued');
    const adminOrder = page.url().replace(/\?.*$/, '');
    const ticketRow = page.getByTestId('ticket-row').first();
    await expect(ticketRow).toHaveText(/TKT-[A-Z2-9]{8}/);
    const code = /TKT-[A-Z2-9]{8}/.exec((await ticketRow.textContent()) ?? '')?.[0] ?? '';
    await scan('issued', paid.url);
    // The ticket page is English only for now; its QR stays black on white.
    await scan('ticket', `/tickets/${code}`, ['']);
    // White on screen and on paper: the print rules turn most grounds off,
    // and a scanner needs the QR's quiet zone either way.
    const qr = page.getByTestId('ticket').locator('[aria-hidden="true"].bg-white');
    const ground = () => qr.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await ground()).toBe('rgb(255, 255, 255)');
    await page.emulateMedia({ media: 'print' });
    expect(await ground()).toBe('rgb(255, 255, 255)');
    await page.emulateMedia({ media: 'screen' });

    // The same ticket, cancelled.
    await page.goto(adminOrder);
    await page.getByTestId('ticket-row').first().getByRole('button', { name: 'Cancel' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/^Reason/).fill('Contrast check');
    await dialog.getByRole('button', { name: 'Cancel ticket' }).click();
    await expect(page).toHaveURL(new RegExp(`cancelled=${code}`));
    await scan('ticket cancelled', `/tickets/${code}`, ['']);

    // Rejected, with the organizer's note.
    const refused = await order('Tanvir Alam', trx('VB'));
    await openInAdmin(refused.reference);
    await page.getByRole('button', { name: /^reject$/i }).click();
    const reject = page.getByRole('dialog');
    await reject.getByLabel(/reason/i).selectOption('amount_mismatch');
    await reject
      .getByLabel(/note to the buyer/i)
      .fill('You sent ৳1,000.00; the order is ৳1,200.00.');
    await reject.getByRole('button', { name: /reject order/i }).click();
    await expect(page.getByRole('status')).toContainText(/order rejected/i);
    await scan('rejected', refused.url);
    await expect(page.getByTestId('rejection-reason')).toBeVisible();

    // My orders, signed in by the email link.
    await page.goto('/account/sign-in');
    await page.getByLabel('Email address').fill(buyer);
    await page.getByRole('button', { name: /email me a sign-in link/i }).click();
    await expect(page.getByRole('status')).toContainText(/check your inbox/i);
    found.push(...(await contrastViolations(page)).map((v) => `sign-in sent: ${v}`));
    await page.getByTestId('exposed-magic-link').click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByTestId('my-orders')).toContainText(paid.reference);
    found.push(...(await contrastViolations(page)).map((v) => `account: ${v}`));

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
