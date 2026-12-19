import { test } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const OUT_DIR =
  process.env.YAAW_V2_SCREENSHOT_DIR || '/opt/cursor/artifacts/ux-modernize/after-v2';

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

test.describe('UX polish screenshots v2', () => {
  test.skip(!process.env.YAAW_CAPTURE_V2, 'set YAAW_CAPTURE_V2=1');

  test.beforeEach(async ({ page }) => {
    await page.route('https://www.google-analytics.com/**', (route) => route.abort());
  });

  test('index and list mobile/desktop + open menu', async ({ page }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/index.html', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(OUT_DIR, 'index-mobile.png'), fullPage: true });

    await page.locator('.navbar-toggler').click();
    await page.locator('#yaawPrimaryNav').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(OUT_DIR, 'index-mobile-menu-open.png'), fullPage: true });

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/index.html', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(OUT_DIR, 'index-desktop.png'), fullPage: true });

    await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
    await page.route('**/core/control/getProductList.php', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(PRODUCT_FIXTURE),
      });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/list.html', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(OUT_DIR, 'list-product-mobile.png'), fullPage: true });
  });
});