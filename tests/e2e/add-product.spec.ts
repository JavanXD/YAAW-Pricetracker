import { test, expect, type Page } from '@playwright/test';

const TEST_EMAIL = 'add-product@example.com';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';
const SAMPLE_PRODUCT = {
  TrackID: 99,
  ProductID: 42,
  ProductTitle: 'Mock Widget',
  ProductUrl: SAMPLE_URL,
  ProductImage: '',
  ProductCode: 'EUR',
  PriceAlarm: 19.99,
  PriceStarted: 29.99,
  IsMuted: 1,
  IsFavorite: 0,
  Min: '25.00',
  Max: '35.00',
  AVG: '30.00',
};

function isBenignConsoleError(text: string): boolean {
  return /google-analytics|analytics\.js|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
    text,
  );
}

async function setupListMocks(page: Page, apiHostPattern: string | RegExp, apiHostExact?: string) {
  const list: unknown[] = [];
  await page.route(apiHostPattern, async (route) => {
    const url = route.request().url();
    if (!url.includes('addProduct.php') && !url.includes('getProductList.php')) {
      return route.continue();
    }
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
    if (url.includes('getProductList.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': route.request().headers()['origin'] || '*' },
        body: JSON.stringify(list),
      });
      return;
    }
    if (url.includes('addProduct.php')) {
      if (apiHostExact) {
        expect(url.startsWith(`${apiHostExact}/core/control/addProduct.php`)).toBeTruthy();
      }
      list.push(SAMPLE_PRODUCT);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': route.request().headers()['origin'] || '*' },
        body: JSON.stringify({ ...SAMPLE_PRODUCT, price: '29.99' }),
      });
    }
  });
  return list;
}

test.describe('same-origin add product', () => {
  test.beforeEach(async ({ page }) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
        throw new Error(`Console error: ${msg.text()}`);
      }
    });
    await page.route('https://www.google-analytics.com/**', (route) => route.abort());
  });

  test('saves product and reload keeps it in list', async ({ page }) => {
    await setupListMocks(page, '**/core/control/**');
    await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
    await page.goto('/list.html');
    await page.fill('#product_url', SAMPLE_URL);
    await page.fill('input[name="price"]', '19.99');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('#accordion')).toContainText('Mock Widget', { timeout: 10_000 });
    await page.reload();
    await expect(page.locator('#accordion')).toContainText('Mock Widget');
  });
});