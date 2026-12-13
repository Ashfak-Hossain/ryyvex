import { expect, test, type Locator, type Page } from './test';

const topOf = (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().top);
const bottomOf = (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().bottom);

// ADR-100 (V1a): the public site's dark theme, its header and footer, and
// the motion rules. No data needed: every assertion holds on any page.

test.describe('dark theme (ADR-100)', () => {
  test('the public roots are dark; the admin stays light', async ({ page }) => {
    await page.goto('/faq');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(11, 10, 16)',
    );
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(
      'dark',
    );
    // Inter on the dark site.
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/Inter/);

    // The global 404 is public too.
    await page.goto('/no-such-page-here');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    // A different root: Next loads a new document, which must come back light.
    await page.goto('/admin/login');
    await expect(html).not.toHaveAttribute('data-theme');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(251, 250, 248)',
    );
  });

  test('the header is the plain ground at the top and glass once the page scrolls, at the same height', async ({
    page,
  }) => {
    await page.goto('/faq');
    const header = page.getByRole('banner');
    const look = () =>
      header.evaluate((el) => {
        const s = getComputedStyle(el);
        return { bg: s.backgroundColor, blur: s.backdropFilter };
      });
    // Opaque at the top, not transparent: the sticky header is its own
    // stacking context, so the logo's screen blend only sees this background.
    await expect(header).toHaveAttribute('data-at-top', '');
    // Polled: the background fades in over the 300ms transition after load.
    await expect.poll(look).toEqual({ bg: 'rgb(11, 10, 16)', blur: 'none' });
    const before = await header.boundingBox();

    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
    await expect(header).not.toHaveAttribute('data-at-top');
    expect((await look()).blur).toMatch(/blur/);
    expect((await header.boundingBox())?.height).toBe(before?.height);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(header).toHaveAttribute('data-at-top', '');
  });

  test('the focus ring is the 3px #E6CCFF outline', async ({ page }) => {
    await page.goto('/faq');
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return { color: s.outlineColor, width: s.outlineWidth, style: s.outlineStyle };
    });
    expect(ring).toEqual({ color: 'rgb(230, 204, 255)', width: '3px', style: 'solid' });
  });
});

test.describe('footer art (ADR-100)', () => {
  test('is lazy, and its box does not move when the picture arrives', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/faq');
    const scene = page.getByTestId('footer-art');
    const img = scene.locator('img');
    await expect(img).toHaveAttribute('loading', 'lazy');
    const before = await scene.evaluate((el) => el.getBoundingClientRect().height);
    const width = await page.locator('footer').evaluate((el) => el.clientWidth);
    // max(300px, 42.87cqi): the art's own shape (2986 x 1280) at this width.
    expect(before).toBeCloseTo(Math.max(300, (width * 1280) / 2986), 0);

    await scene.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
    expect(await scene.evaluate((el) => el.getBoundingClientRect().height)).toBe(before);
    // AVIF where the browser takes it.
    expect(await img.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(
      /footer-art-\d+\.avif$/,
    );
  });

  test('on a phone it is 300px tall and the legal links sit under it, clear of the stage', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/faq');
    const scene = page.getByTestId('footer-art');
    expect(await scene.evaluate((el) => el.getBoundingClientRect().height)).toBe(300);
    await scene.scrollIntoViewIfNeeded();
    // Stacked in three lines the row is taller than the gap under the stage,
    // so below lg it leaves the art whole and sits on the plain night.
    const legal = page.getByRole('navigation', { name: 'Legal' });
    await expect(legal.getByRole('link', { name: 'Terms' })).toBeVisible();
    const art = await bottomOf(scene);
    expect(await topOf(legal)).toBeGreaterThanOrEqual(art);
  });

  test('on a desktop the one-line legal row is laid over the art foot', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/faq');
    const scene = page.getByTestId('footer-art');
    await scene.scrollIntoViewIfNeeded();
    const legal = page.getByRole('navigation', { name: 'Legal' });
    await expect(legal.getByRole('link', { name: 'Terms' })).toBeVisible();
    // Inside the art's box, in its foot.
    expect(await topOf(legal)).toBeGreaterThan(await topOf(scene));
    expect(await bottomOf(legal)).toBeLessThanOrEqual(await bottomOf(scene));
  });
});

test.describe('motion (ADR-100)', () => {
  // The footer's lights call drawImage on every frame they draw; nothing else
  // on these pages draws on a canvas. Counting draws (not rAF, which Lenis
  // also uses) shows whether the loop runs.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __draws: number };
      w.__draws = 0;
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (
        this: CanvasRenderingContext2D,
        ...args: unknown[]
      ) {
        w.__draws += 1;
        return (draw as (...a: unknown[]) => void).apply(this, args);
      } as typeof draw;
    });
  });
  const draws = (page: Page) =>
    page.evaluate(() => (window as unknown as { __draws: number }).__draws);
  /** Draws made over `ms`, after letting a frame already queued finish. */
  async function drawsOver(page: Page, ms: number) {
    await page.waitForTimeout(100);
    const before = await draws(page);
    await page.waitForTimeout(ms);
    return (await draws(page)) - before;
  }

  test('a mouse gets Lenis; the footer etches in from off screen, and its lights run only while seen', async ({
    page,
  }) => {
    await page.goto('/faq');
    await expect(page.locator('html')).toHaveClass(/\blenis\b/);
    const scene = page.getByTestId('footer-art');
    await expect(scene).toHaveAttribute('data-etch', 'armed');
    expect(await drawsOver(page, 500)).toBe(0);

    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-etch', 'run');
    await expect.poll(() => draws(page)).toBeGreaterThan(0);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    expect(await drawsOver(page, 500)).toBe(0);
  });

  test('the lights stop while the tab is hidden', async ({ page }) => {
    await page.goto('/faq');
    await page.getByTestId('footer-art').scrollIntoViewIfNeeded();
    await expect.poll(() => draws(page)).toBeGreaterThan(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await drawsOver(page, 500)).toBe(0);
  });

  test('a footer already on screen at load is never hidden to be etched in', async ({ page }) => {
    await page.goto('/contact');
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 1280, height: height + 200 });
    await page.reload();
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByTestId('footer-art')).toBeInViewport();
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('footer-art')).not.toHaveAttribute('data-etch');
  });

  test('a click on a link while the wheel is still easing lands the new page at its top', async ({
    page,
  }) => {
    await page.goto('/faq');
    await expect(page.locator('html')).toHaveClass(/\blenis\b/);
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(80); // still easing: Lenis takes about a second
    await page.getByRole('banner').getByRole('link', { name: 'Contact', exact: true }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await page.waitForTimeout(1200); // past the old easing's end
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('under prefers-reduced-motion nothing moves: no Lenis, no etch, no lights, no animations', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/faq');
    // Give the client a moment to mount before asserting absence.
    await expect(page.getByRole('banner')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
    const scene = page.getByTestId('footer-art');
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).not.toHaveAttribute('data-etch');
    expect(await drawsOver(page, 500)).toBe(0);
    expect(
      await page.evaluate(
        () => document.getAnimations().filter((a) => a.playState === 'running').length,
      ),
    ).toBe(0);
  });

  test('turning reduced motion on while the page is open stops the lights at once', async ({
    page,
  }) => {
    await page.goto('/faq');
    await page.getByTestId('footer-art').scrollIntoViewIfNeeded();
    await expect.poll(() => draws(page)).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
    expect(await drawsOver(page, 500)).toBe(0);
  });
});
