import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'pages-add@example.com';
const API_HOST = 'https://www.yaaw.de';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';
const PAGES_PRODUCT = {
  TrackID: 1,
  ProductID: 7,
  ProductTitle: 'Pages Saved',
  ProductUrl: SAMPLE_URL,
  ProductImage: '',
  ProductCode: 'EUR',
  PriceAlarm: 9.99,
  PriceStarted: 12,
  IsMuted: 0,
  IsFavorite: 0,
  Min: '9',
  Max: '12',
  AVG: '10.5',
  LatestPrice: '9.99',
  Sparkline: [12, 10, 9.99],
};

function isBenignConsoleError(text: string): boolean {
  return /google-analytics|analytics\.js|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
    text,
  );
}

test.beforeEach(async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
      throw new Error(`Console error: ${msg.text()}`);
    }
  });
  await page.route('https://www.google-analytics.com/**', (route) => route.abort());
});

test('Pages build posts addProduct to API_BASE and persists in list', async ({ page }) => {
  const list: unknown[] = [];
  let addUrl = '';

  const cors = { 'Access-Control-Allow-Origin': '*' };

  await page.route('**/core/control/**', async (route) => {
    const url = route.request().url();
    if (!url.includes('www.yaaw.de')) {
      await route.continue();
      return;
    }
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...cors,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
        },
        body: '',
      });
      return;
    }
    if (url.includes('suggestProductPrice.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: cors,
        body: JSON.stringify({
          ok: true,
          current_price: '12.00',
          currency: 'EUR',
          suggested_alarm: '10.80',
          cached: false,
        }),
      });
      return;
    }
    if (url.includes('getProductList.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: cors,
        body: JSON.stringify(list),
      });
      return;
    }
    if (url.includes('addProduct.php')) {
      addUrl = url;
      list.push(PAGES_PRODUCT);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: cors,
        body: JSON.stringify({ ...PAGES_PRODUCT, price: '12.00' }),
      });
      return;
    }
    await route.abort();
  });

  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');

  const apiBase = await page.evaluate(
    () => (window as unknown as { YAAW_CONFIG?: { API_BASE?: string } }).YAAW_CONFIG?.API_BASE,
  );
  expect(apiBase).toBe(API_HOST);

  await page.fill('#product_url', SAMPLE_URL);
  await expect(page.locator('#yaaw-price-hint')).toBeVisible({ timeout: 10_000 });
  await page.fill('#yaaw-alarm-price', '9.99');
  await page.locator('form button[type="submit"]').click();

  expect(addUrl).toContain(`${API_HOST}/core/control/addProduct.php`);
  await expect(page.locator('#accordion')).toContainText('Pages Saved', { timeout: 10_000 });
  await page.reload();
  await expect(page.locator('#accordion')).toContainText('Pages Saved');
});