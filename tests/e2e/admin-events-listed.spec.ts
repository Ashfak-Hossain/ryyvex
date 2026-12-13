import path from 'node:path';
import { expect, test, type Page } from './test';
import { signInAsAdmin } from './fixtures/admin';

// Requires MinIO (docker compose) for the cover.
// ADR-098: a listed-only event is shown here and sold elsewhere. It publishes
// without a ticket type, its prices are display rows, and nothing on the
// public side can start an order.
const COVER = path.join(__dirname, 'fixtures', 'cover.png');
const TICKET_URL = 'https://www.quicket.com/events/e2e-listed-show';

async function openTab(page: Page, name: 'Details' | 'Cover image' | 'Ticket types' | 'Publish') {
  await page
    .getByRole('navigation', { name: /event sections/i })
    .getByRole('link', { name })
    .click();
}

async function addListedRow(page: Page, name: string, price: string, note?: string) {
  await openTab(page, 'Ticket types');
  await page
    .getByRole('link', { name: /add ticket type/i })
    .first()
    .click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel(/^Price/).fill(price);
  if (note) await page.getByLabel(/^Note/).fill(note);
  // A listed row has no quantity: there is nothing to sell or hold.
  await expect(page.getByLabel('Quantity', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /add ticket type/i }).click();
  await expect(page).toHaveURL(/tab=ticket-types$/);
}

test.describe('listed-only events (tickets sold elsewhere)', () => {
  test('publishes without a ticket type, links out, and never opens registration', async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const title = `E2E Listed ${Date.now()}`;

    await page.goto('/admin/events/new');
    await page.getByLabel('Title', { exact: true }).fill(title);
    await page
      .getByLabel('Venue', { exact: true })
      .fill('Australian International School, 300 Feet');
    await page.getByLabel(/^Starts at/).fill('2030-12-18T17:30');
    // The registration window applies only to selling here, so it hides.
    await expect(page.getByLabel(/^Registration opens/)).toBeVisible();
    await page.getByLabel(/tickets sold elsewhere/i).check();
    await expect(page.getByLabel(/^Registration opens/)).toBeHidden();
    await page.getByLabel('Ticket page link').fill(TICKET_URL);
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
    const slug = await page.getByLabel(/^URL slug/).inputValue();
    const editUrl = page.url();

    // Only the cover blocks publishing: no ticket type check for a listed event.
    await openTab(page, 'Publish');
    const checklist = page.getByRole('list', { name: /publish readiness/i });
    await expect(checklist.getByRole('listitem').filter({ hasText: /ticket type/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^publish$/i })).toBeDisabled();

    await openTab(page, 'Cover image');
    await page.getByTestId('cover-file').setInputFiles(COVER);
    await expect(page.getByTestId('cover-image')).toBeVisible();

    // Ready with no rows at all: prices are optional, display-only.
    await openTab(page, 'Publish');
    await expect(page.getByRole('button', { name: /^publish$/i })).toBeEnabled();

    await addListedRow(page, 'Gallery', '500');
    await addListedRow(page, 'Standing', '300', 'Gates open 4:30 PM');

    await openTab(page, 'Publish');
    await page.getByRole('button', { name: /^publish$/i }).click();
    await expect(page.getByTestId('event-status')).toHaveText('published');

    // Published: the switch is locked, the link stays editable.
    await page.goto(editUrl);
    await expect(page.getByLabel(/tickets sold elsewhere/i)).toBeDisabled();
    await expect(page.getByLabel(/tickets sold elsewhere/i)).toBeChecked();
    await expect(page.getByLabel('Ticket page link')).toBeEditable();

    // The card on /events names the ticket site and the lowest listed price.
    await page.goto('/events');
    const card = page.getByTestId('upcoming-events').getByRole('link', { name: new RegExp(title) });
    await expect(card).toHaveAttribute('href', `/events/${slug}`);
    await expect(card.getByText('Tickets on quicket.com', { exact: true })).toBeVisible();
    await expect(card).toContainText('From ৳300.00');

    // The event page: the only action leaves for the ticket site.
    await card.click();
    await expect(page).toHaveURL(new RegExp(`/events/${slug}$`));
    const cta = page.getByTestId('external-tickets').filter({ visible: true });
    await expect(cta).toContainText('Get tickets on quicket.com');
    await expect(cta).toHaveAttribute('href', TICKET_URL);
    await expect(cta).toHaveAttribute('target', '_blank');
    await expect(cta).toHaveAttribute('rel', 'noopener');
    await expect(page.getByRole('link', { name: /register|buy tickets/i })).toHaveCount(0);
    // P7: no sale dates here, but the show itself is still counted down to.
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', /^Starts in \d+ days/);

    const rows = page.getByTestId('listed-ticket-list').filter({ visible: true });
    await expect(rows.getByRole('listitem')).toHaveCount(2);
    await expect(rows).toContainText('Standing');
    await expect(rows).toContainText('Gates open 4:30 PM');
    await expect(rows).toContainText('৳300.00');
    await expect(rows).toContainText('Gallery');
    await expect(rows).toContainText('৳500.00');

    // JSON-LD offers point at the ticket site, not at a register page here.
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.join('\n')).toContain(TICKET_URL);
    expect(ld.join('\n')).not.toContain(`/events/${slug}/register`);

    // No registration route at all.
    const register = await page.goto(`/events/${slug}/register`);
    expect(register?.status()).toBe(404);
  });
});
