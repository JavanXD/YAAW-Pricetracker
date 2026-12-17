import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'pages-add@example.com';
const API_HOST = 'https://www.yaaw.de';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';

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

  await page.route(`${API_HOST}/core/control/**`, async (route) => {
    const url = route.request().url();
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': 'https://javanxd.github.io',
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
        headers: { 'Access-Control-Allow-Origin': 'https://javanxd.github.io' },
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
        headers: { 'Access-Control-Allow-Origin': 'https://javanxd.github.io' },
        body: JSON.stringify(list),
      });
      return;
    }
    if (url.includes('addProduct.php')) {
      addUrl = url;
      list.push({
        TrackID: 1,
        ProductTitle: 'Pages Saved',
        ProductUrl: SAMPLE_URL,
        ProductImage: '',
        ProductCode: 'EUR',
        PriceAlarm: 9.99,
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': 'https://javanxd.github.io' },
        body: JSON.stringify({ title: 'Pages Saved', price: '12.00' }),
      });
    }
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