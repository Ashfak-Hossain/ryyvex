import path from 'node:path';
import { expect, test, type Page } from './test';
import { signInAsAdmin } from './fixtures/admin';

// Requires MinIO (docker compose).
const COVER = path.join(__dirname, 'fixtures', 'cover.png');
// Canonical/OG URLs use the configured public origin, not the port under test.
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

/** Creates a publishable event through the admin; returns its slug. */
async function createPublishableEvent(
  page: Page,
  title: string,
  opts: { startsAt?: string; registrationOpensAt?: string; registrationClosesAt?: string } = {},
): Promise<string> {
  await page.goto('/admin/events/new');
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Venue', { exact: true }).fill('ICCB Hall 4, Dhaka');
  await page.getByLabel('Description').fill('Four acts, one night, no support slots.');
  await page.getByLabel(/^Starts at/).fill(opts.startsAt ?? '2030-10-01T19:00');
  if (opts.registrationOpensAt) {
    await page.getByLabel(/^Registration opens/).fill(opts.registrationOpensAt);
  }
  if (opts.registrationClosesAt) {
    await page.getByLabel(/^Registration closes/).fill(opts.registrationClosesAt);
  }
  await page.getByRole('button', { name: /create event/i }).click();
  await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
  const slug = await page.getByLabel(/^URL slug/).inputValue();

  for (const [name, price, qty] of [
    ['Early Bird', '800', '100'],
    ['General', '1200', '400'],
    ['VIP', '3500', '50'],
  ]) {
    await openTab(page, 'Ticket types');
    await page
      .getByRole('link', { name: /add ticket type/i })
      .first()
      .click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel(/^Price/).fill(price);
    await page.getByLabel('Quantity', { exact: true }).fill(qty);
    await page.getByRole('button', { name: /add ticket type/i }).click();
    await expect(page).toHaveURL(/tab=ticket-types$/);
  }

  await openTab(page, 'Cover image');
  await page.getByTestId('cover-file').setInputFiles(COVER);
  await expect(page.getByTestId('cover-image')).toBeVisible();
  return slug;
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

async function publish(page: Page) {
  await openTab(page, 'Publish');
  await page.getByRole('button', { name: /^publish$/i }).click();
  await expect(page.getByTestId('event-status')).toHaveText('published');
}

test.describe('public event page (A2)', () => {
  test('PHASE 2 EXIT: a published event renders with Open Graph tags for Facebook', async ({
    page,
    request,
  }) => {
    await signInAsAdmin(page);
    const title = `Public Event ${Date.now()}`;
    // Registration must already be open: the default window (20 days before a
    // 2030 event) would put the page in its not_open state.
    const slug = await createPublishableEvent(page, title, {
      registrationOpensAt: '2026-01-01T10:00',
    });

    // Not public while draft.
    expect((await request.get(`/events/${slug}`)).status()).toBe(404);

    await publish(page);
    await page.goto(`/events/${slug}`);

    // Content.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByText('1 Oct 2030, 7:00 PM (Dhaka)')).toBeVisible();
    await expect(page.getByText('ICCB Hall 4, Dhaka').first()).toBeVisible();
    await expect(page.getByTestId('event-cover')).toBeVisible();
    // P7: the title band counts down to the start, named to the minute.
    await expect(page.getByRole('timer')).toHaveAttribute(
      'aria-label',
      /^Starts in \d+ days, \d+ hours?, \d+ minutes?$/,
    );
    // The description is rich text (ADR-010): rendered as a paragraph, not raw markup.
    await expect(page.locator('.rich-text p')).toHaveText(
      'Four acts, one night, no support slots.',
    );
    // Two ticket lists exist (mobile + desktop panel); assert on the visible one.
    const general = page.locator('li:visible').filter({ hasText: 'General' }).first();
    await expect(general).toContainText('৳1,200.00');
    await expect(general).toContainText('400 left');
    await expect(page.getByRole('link', { name: /^register$/i }).first()).toHaveAttribute(
      'href',
      `/events/${slug}/register`,
    );
    await expect(
      page.getByRole('link', { name: /share on facebook|^facebook$/i }).first(),
    ).toHaveAttribute('href', /facebook\.com\/sharer/);

    // Open Graph — what Facebook's crawler reads from the server HTML.
    const meta = (p: string) => page.locator(`head meta[property="${p}"]`).getAttribute('content');
    expect(await meta('og:title')).toBe(title);
    expect(await meta('og:url')).toBe(`${SITE}/events/${slug}`);
    expect(await meta('og:type')).toBe('website');
    expect(await meta('og:image')).toMatch(
      /^http:\/\/localhost:9000\/.+\/events\/.+\/cover-.+\.png$/,
    );
    expect(await meta('og:image:width')).toBe('1200');
    expect(await meta('og:image:height')).toBe('630');
    expect(await meta('og:description')).toContain('Four acts');
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE}/events/${slug}`,
    );
    await expect(page).toHaveTitle(`${title} · Ryyvex`);
  });

  test('before registration opens: prices shown, quantities hidden, CTA states the wait', async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const slug = await createPublishableEvent(page, `Not Open ${Date.now()}`, {
      startsAt: '2030-10-01T19:00',
      registrationOpensAt: '2030-09-11T10:00',
    });
    await publish(page);
    await page.goto(`/events/${slug}`);

    await expect(page.getByRole('status').filter({ hasText: /registration opens/i })).toBeVisible();
    await expect(page.locator('li:visible').filter({ hasText: 'Early Bird' })).toContainText(
      '৳800.00',
    );
    await expect(page.getByText(/\d+ left/)).toHaveCount(0);
    await expect(page.getByText(/^Opens in \d+ days$/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /^register$/i })).toHaveCount(0);
  });

  test('phones never scroll sideways: the bottom bar fits, open and closing soon', async ({
    page,
    browser,
  }) => {
    await signInAsAdmin(page);
    const open = await createPublishableEvent(page, `Phone Open ${Date.now()}`, {
      registrationOpensAt: '2026-01-01T10:00',
    });
    await publish(page);
    // Closing soon: registration ends within 48 h. The show itself is years
    // out, so it never becomes another spec's home hero.
    const closing = await createPublishableEvent(page, `Phone Closing ${Date.now()}`, {
      registrationOpensAt: '2026-01-01T10:00',
      registrationClosesAt: dhakaInput(new Date(Date.now() + 24 * 3_600_000)),
    });
    await publish(page);

    for (const width of [320, 390]) {
      const phone = await browser.newContext({ viewport: { width, height: 800 } });
      const p = await phone.newPage();
      for (const [slug, label, withPrice] of [
        [open, /^Register$/, true],
        // 550 tickets: the longest label a real show would carry.
        [closing, /^Register — 550 tickets left$/, false],
      ] as const) {
        await p.goto(`/events/${slug}`);
        const bar = p.getByTestId('mobile-cta');
        const button = bar.getByRole('link', { name: label });
        await expect(button).toBeVisible();
        // The whole button and its label sit inside the screen.
        const box = (await button.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        expect(
          await p.evaluate(() => document.documentElement.scrollWidth),
          `${slug} at ${width}px scrolls sideways`,
        ).toBe(width);
        // The price rides beside a plain "Register" only while open.
        await expect(bar.locator('..').getByText(/^from ৳/)).toHaveCount(withPrice ? 1 : 0);
        // A slim strip: the panel above carries the note, not the bar (V1b).
        expect((await bar.locator('..').boundingBox())!.height).toBeLessThan(120);
      }
      await phone.close();
    }
  });

  // P7: the "Starts in" clock. The server sends placeholder cells the same
  // size as the filled ones, so hydration moves nothing; with scripting off
  // the cells could only show dashes, so they are hidden.
  test('the start countdown fills in without moving, and hides without JS', async ({
    page,
    browser,
  }) => {
    await signInAsAdmin(page);
    const slug = await createPublishableEvent(page, `Countdown ${Date.now()}`, {
      registrationOpensAt: '2026-01-01T10:00',
    });
    await publish(page);

    // 320: the smallest phone; the 2030 event shows four-digit days.
    for (const width of [320, 390, 1280]) {
      const viewport = { width, height: 900 };
      // Scripts blocked, scripting on: what a visitor sees before hydration.
      const before = await browser.newContext({ viewport });
      // Scripts only: the stylesheets sit in the same folder and must load.
      await before.route(/\.js(\?|$)/, (route) => route.abort());
      const raw = await before.newPage();
      await raw.goto(`/events/${slug}`);
      const placeholder = raw.getByRole('timer');
      await expect(placeholder).toBeVisible();
      await expect(placeholder).toContainText('–');
      const unfilled = (await placeholder.boundingBox())!;
      await before.close();

      const live = await browser.newContext({ viewport });
      const p = await live.newPage();
      await p.goto(`/events/${slug}`);
      const timer = p.getByRole('timer');
      await expect(timer).toHaveAttribute('aria-label', /^Starts in \d+ days/);
      await expect(timer).not.toContainText('–');
      // Each number fits inside its own cell (overflow would not scroll the page).
      for (const digits of await timer.locator('.font-mono').all()) {
        expect(
          await digits.evaluate((el) => el.scrollWidth <= el.clientWidth),
          `a countdown number overflows its cell at ${width}px`,
        ).toBe(true);
      }
      const filled = (await timer.boundingBox())!;
      expect(filled, `the countdown moved at ${width}px`).toEqual(unfilled);
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await live.close();
    }

    const noJs = await browser.newContext({ javaScriptEnabled: false });
    const plain = await noJs.newPage();
    await plain.goto(`/events/${slug}`);
    await expect(plain.getByRole('heading', { level: 1 })).toBeVisible();
    // Rendered, so the page is the same for every visitor, but not shown.
    // (A CSS locator: getByRole never sees an element that is display:none.)
    const hiddenTimer = plain.locator('[role="timer"]');
    await expect(hiddenTimer).toHaveCount(1);
    await expect(hiddenTimer).toBeHidden();
    // The exact start is still on the page, in words.
    await expect(plain.getByText('1 Oct 2030, 7:00 PM (Dhaka)')).toBeVisible();
    await noJs.close();
  });

  test('a past (archived) event keeps its page without a CTA', async ({ page }) => {
    await signInAsAdmin(page);
    const slug = await createPublishableEvent(page, `Past Event ${Date.now()}`, {
      startsAt: '2020-01-01T19:00',
    });
    // Can't publish a past event; archive keeps the page public.
    await openTab(page, 'Publish');
    await page.getByRole('button', { name: /^archive$/i }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /archive event/i })
      .click();
    await expect(page.getByTestId('event-status')).toHaveText('archived');

    await page.goto(`/events/${slug}`);
    await expect(page.getByText(/^Happened /)).toBeVisible();
    // P7: nothing to count down to once it has happened.
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^register/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /see upcoming events/i }).first()).toBeVisible();
  });
});

// V1b (ADR-100): the title band, its poster and the ticket panel.
test.describe('event page design (V1b)', () => {
  test('the poster box keeps its size while the cover loads, and stays a box without one', async ({
    page,
    browser,
  }) => {
    await signInAsAdmin(page);
    const slug = await createPublishableEvent(page, `Poster Box ${Date.now()}`, {
      registrationOpensAt: '2026-01-01T10:00',
    });
    await publish(page);

    for (const width of [390, 1280]) {
      const viewport = { width, height: 900 };
      // The optimizer's response held back: the box as first painted.
      const held = await browser.newContext({ viewport });
      await held.route(/\/_next\/image/, (route) => route.abort());
      const before = await held.newPage();
      await before.goto(`/events/${slug}`);
      const emptyBox = (await before.locator('.event-poster').boundingBox())!;
      const emptyTitle = (await before.getByRole('heading', { level: 1 }).boundingBox())!;
      await held.close();

      const live = await browser.newContext({ viewport });
      const p = await live.newPage();
      await p.goto(`/events/${slug}`);
      const cover = p.getByTestId('event-cover');
      await expect
        .poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
        .toBeGreaterThan(0);
      expect(
        (await p.locator('.event-poster').boundingBox())!,
        `poster moved at ${width}px`,
      ).toEqual(emptyBox);
      expect(
        (await p.getByRole('heading', { level: 1 }).boundingBox())!,
        `title moved at ${width}px`,
      ).toEqual(emptyTitle);
      // 16:10, whatever shape the upload was.
      expect(emptyBox.width / emptyBox.height).toBeCloseTo(1.6, 1);
      await live.close();
    }

    // An archived event that never had a cover: the title on the event's
    // deep shade, in the same 16:10 box, hidden from screen readers.
    await page.goto('/admin/events/new');
    const title = `No Cover ${Date.now()}`;
    await page.getByLabel('Title', { exact: true }).fill(title);
    await page.getByLabel('Venue', { exact: true }).fill('ICCB Hall 4, Dhaka');
    await page.getByLabel(/^Starts at/).fill('2020-01-01T19:00');
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/edit$/);
    const bare = await page.getByLabel(/^URL slug/).inputValue();
    await openTab(page, 'Publish');
    await page.getByRole('button', { name: /^archive$/i }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /archive event/i })
      .click();
    await expect(page.getByTestId('event-status')).toHaveText('archived');

    await page.goto(`/events/${bare}`);
    const placeholder = page.getByTestId('event-cover-placeholder');
    await expect(placeholder).toBeVisible();
    await expect(placeholder).toHaveText(title);
    await expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    await expect(page.getByTestId('event-cover')).toHaveCount(0);
    const box = (await page.locator('.event-poster').boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(1.6, 1);
  });

  test('a type whose sales ended keeps its price, greyed but not struck through', async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const slug = await createPublishableEvent(page, `Ended Type ${Date.now()}`, {
      registrationOpensAt: '2026-01-01T10:00',
    });
    await openTab(page, 'Ticket types');
    await page
      .getByRole('link', { name: /add ticket type/i })
      .first()
      .click();
    await page.getByLabel('Name', { exact: true }).fill('Super Early');
    await page.getByLabel(/^Price/).fill('600');
    await page.getByLabel('Quantity', { exact: true }).fill('20');
    await page.getByLabel(/^Sales start/).fill('2026-01-01T10:00');
    await page.getByLabel(/^Sales end/).fill('2026-02-01T10:00');
    await page.getByRole('button', { name: /add ticket type/i }).click();
    await expect(page).toHaveURL(/tab=ticket-types$/);
    await publish(page);

    await page.goto(`/events/${slug}`);
    const row = page.locator('li:visible').filter({ hasText: 'Super Early' });
    await expect(row).toContainText('৳600.00');
    // The desktop row names the end instead of a "Closed" chip.
    await expect(row).toContainText(/sales ended/i);
    // A line through a price reads as a discount (V0 review fix 4).
    const struck = await row.evaluate((li) =>
      [li, ...li.querySelectorAll('*')].some((el) =>
        getComputedStyle(el).textDecorationLine.includes('line-through'),
      ),
    );
    expect(struck).toBe(false);
  });

  test('the poster tilts for a mouse only, and lies flat under reduced motion and on touch', async ({
    page,
    browser,
  }) => {
    await signInAsAdmin(page);
    const slug = await createPublishableEvent(page, `Tilt ${Date.now()}`, {
      registrationOpensAt: '2026-01-01T10:00',
    });
    await publish(page);

    // Every rotateX/rotateY angle in the inline transform, in degrees. Parsed,
    // not pattern-matched: a gate that leaks shows small angles like 0.42deg
    // in the spring's first frames, which a "doesn't start with 0" regex lets through.
    const angles = (transform: string) =>
      [...transform.matchAll(/rotate[XY]\((-?[\d.]+)deg\)/g)].map((match) => Number(match[1]));

    const mouse = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const m = await mouse.newPage();
    await m.goto(`/events/${slug}`);
    const tilt = m.locator('[data-tilt]');
    await expect(tilt).toHaveAttribute('data-tilt', 'on');
    const box = (await tilt.boundingBox())!;
    await m.mouse.move(box.x + box.width - 4, box.y + 4, { steps: 5 });
    await expect
      .poll(async () =>
        angles(await tilt.evaluate((el) => el.style.transform)).some((a) => a !== 0),
      )
      .toBe(true);
    // The reveals only rise: a card caught at the fold is never half faded.
    const opacities = await m
      .locator('.reveal')
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(opacities.length).toBeGreaterThan(0);
    expect(opacities.every((o) => o === '1'), `faded: ${opacities.join(', ')}`).toBe(true);
    await mouse.close();

    for (const options of [
      { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' as const },
      { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    ]) {
      const ctx = await browser.newContext(options);
      const p = await ctx.newPage();
      await p.goto(`/events/${slug}`);
      const still = p.locator('[data-tilt]');
      await expect(still).toHaveAttribute('data-tilt', 'off');
      const b = (await still.boundingBox())!;
      await p.mouse.move(b.x + b.width - 4, b.y + 4, { steps: 5 });
      // Give a leaking spring time to show before judging the frame.
      await p.waitForTimeout(400);
      const transform = await still.evaluate((el) => el.style.transform);
      expect(
        angles(transform).every((a) => a === 0),
        `tilted: ${transform}`,
      ).toBe(true);

      if (options.reducedMotion === 'reduce') {
        // ADR-100: reduced motion turns the scroll reveals into still frames.
        // The a11y suite relies on this to judge final colours, so pin it here.
        const cards = await p.locator('.reveal').evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el);
            return { name: style.animationName, opacity: style.opacity };
          }),
        );
        expect(cards.length).toBeGreaterThan(0);
        for (const card of cards) expect(card).toEqual({ name: 'none', opacity: '1' });
      }
      await ctx.close();
    }
  });

  test('a 200-character title wraps on a phone without sideways scroll', async ({
    page,
    browser,
  }) => {
    await signInAsAdmin(page);
    const stamp = String(Date.now());
    // A long unbroken word too: band names and hashtags do this.
    const long = `Night Market Presents Supercalifragilisticexpialidocious-Unplugged ${stamp} `;
    const title = long.padEnd(200, 'and the long night of live music ').slice(0, 200).trim();
    const slug = await createPublishableEvent(page, title, {
      registrationOpensAt: '2026-01-01T10:00',
    });
    await publish(page);

    for (const width of [320, 390]) {
      const phone = await browser.newContext({ viewport: { width, height: 800 } });
      const p = await phone.newPage();
      await p.goto(`/events/${slug}`);
      const h1 = p.getByRole('heading', { level: 1 });
      await expect(h1).toBeVisible();
      const box = (await h1.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      // The box can fit while its text spills out of it; this catches that.
      expect(await h1.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        `the page scrolls sideways at ${width}px`,
      ).toBe(width);
      await phone.close();
    }
  });
});
