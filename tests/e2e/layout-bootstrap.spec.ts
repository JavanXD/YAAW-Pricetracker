import { test, expect } from '@playwright/test';

const STATIC_PAGES = ['/index.html', '/impressum.html'];

const MOBILE_WIDTHS = [360, 390];

const isBenignConsoleError = (text: string): boolean =>
  /google-analytics|analytics\.js|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
    text,
  );

const PRODUCT_FIXTURE = [
  {
    TrackID: 42,
    ProductID: 7,
    ProductTitle: 'Beispiel Produkt für Layout',
    ProductUrl: 'https://www.amazon.de/dp/B079QHMFWC/',
    ProductImage: 'https://via.placeholder.com/120',
    ProductCode: 'EUR',
    PriceAlarm: '29.99',
    PriceStarted: '34.99',
    Max: '39.99',
    Min: '27.50',
    AVG: '33.10',
    IsFavorite: 0,
    IsMuted: 0,
  },
];

test.beforeEach(async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
      throw new Error(`Console error: ${msg.text()}`);
    }
  });
  await page.route('https://www.google-analytics.com/**', (route) => route.abort());
});

for (const width of MOBILE_WIDTHS) {
  test.describe(`mobile layout ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test('no horizontal overflow on static pages', async ({ page }) => {
      for (const path of STATIC_PAGES) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
      }
    });

    test('list page fits viewport width', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Noch keine Produkte in der Liste.', code: 'empty' }),
        });
      });
      await page.goto('/list.html', { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });

    test('product title allows two lines and empty alert hidden', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(PRODUCT_FIXTURE),
        });
      });
      await page.goto('/list.html', { waitUntil: 'networkidle' });
      await expect(page.locator('#yaaw-empty-products')).toBeHidden();
      const title = page.locator('.yaaw-product-title').first();
      await expect(title).toContainText('Beispiel Produkt');
      const box = await title.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.height).toBeGreaterThan(18);
      }
    });

    test('product action buttons meet minimum tap size', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(PRODUCT_FIXTURE),
        });
      });
      await page.goto('/list.html', { waitUntil: 'networkidle' });
      const btn = page.locator('.yaaw-icon-btn').first();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    });
  });
}