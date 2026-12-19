import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'charts-ux@example.com';
const SAMPLE = {
  TrackID: 12,
  ProductID: 34,
  ProductTitle: 'SVG Test Produkt',
  ProductUrl: 'https://www.amazon.de/dp/B079QHMFWC/',
  ProductImage: '',
  ProductCode: 'EUR',
  PriceAlarm: 25,
  PriceStarted: 30,
  IsMuted: 0,
  IsFavorite: 1,
  Min: '20',
  Max: '40',
  AVG: '30',
  LatestPrice: '22',
  Sparkline: [30, 28, 26, 24, 22],
};

test('list page loads self-hosted chart module only', async ({ page }) => {
  const externalScripts: string[] = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (/gstatic\.com\/charts/i.test(url)) {
      externalScripts.push(url);
    }
    if (url.includes('getProductList.php')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([SAMPLE]),
      });
    }
    return route.continue();
  });

  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');

  await expect(page.locator('#accordion .yaaw-product-card')).toContainText('SVG Test Produkt');
  await expect(page.getByRole('img', { name: 'Kurzverlauf der letzten Preise' })).toBeVisible();
  expect(externalScripts).toHaveLength(0);
  await expect(page.locator('#yaaw-list-toolbar')).toBeVisible();
});

test('detail chart renders SVG with range controls', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([SAMPLE]),
    });
  });

  await page.route('**/core/control/getProductPrices.php', async (route) => {
    const now = Date.now();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        points: [
          { t: now - 86400000 * 40, p: 35 },
          { t: now - 86400000 * 10, p: 28 },
          { t: now, p: 22 },
        ],
        cols: [],
        rows: [],
      }),
    });
  });

  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await expect(page.locator('#accordion .yaaw-product-card')).toBeVisible();
  await page.locator('a[href="#collapse_12"]').click();
  await page.locator('[data-yaaw-action="chart"]').click();
  await expect(page.getByRole('img', { name: /Preisverlauf mit/ })).toBeVisible();
  await expect(page.getByRole('button', { name: '90 T' })).toHaveClass(/active/);
  await expect(page.locator('.yaaw-chart-badges')).toContainText('Tief:');
  await expect(page.locator('.yaaw-chart-badges')).toContainText('Hoch:');
});

test('dark mode toggle sets data-bs-theme', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await page.locator('[data-yaaw-theme-toggle]').first().click();
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
});

test('visual: list desktop light and dark', async ({ page }) => {
  await page.route('**/core/control/**', async (route) => {
    const url = route.request().url();
    if (url.includes('getProductList.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([SAMPLE]),
      });
      return;
    }
    return route.continue();
  });
  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_theme', 'light');
  }, TEST_EMAIL);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/list.html');
  await page.screenshot({ path: '/opt/cursor/artifacts/list-desktop-light.png', fullPage: true });
  await page.locator('[data-yaaw-theme-toggle]').first().click();
  await page.screenshot({ path: '/opt/cursor/artifacts/list-desktop-dark.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '/opt/cursor/artifacts/list-mobile-dark.png', fullPage: true });
});