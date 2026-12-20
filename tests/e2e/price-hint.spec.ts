import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'price-hint@example.com';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';

function isBenignConsoleError(text: string): boolean {
  return /google-analytics|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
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

test('price hint stays hidden until URL is entered', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await expect(page.locator('#yaaw-price-hint')).toHaveClass(/d-none/);
});

test('paste URL shows chips and saves without manual alarm price', async ({ page }) => {
  const list: unknown[] = [];
  await page.route('**/core/control/**', async (route) => {
    const url = route.request().url();
    if (url.includes('suggestProductPrice.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          current_price: '100.00',
          currency: 'EUR',
          suggested_alarm: '90.00',
          cached: false,
        }),
      });
      return;
    }
    if (url.includes('getProductList.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(list),
      });
      return;
    }
    if (url.includes('addProduct.php')) {
      list.push({
        TrackID: 1,
        ProductID: 7,
        ProductTitle: 'Hinweis-Produkt',
        ProductUrl: SAMPLE_URL,
        ProductImage: '',
        ProductCode: 'EUR',
        PriceAlarm: 0,
        PriceStarted: 100,
        IsMuted: 0,
        IsFavorite: 0,
        Min: '90',
        Max: '110',
        AVG: '100',
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ title: 'Hinweis-Produkt' }),
      });
    }
  });

  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await page.fill('#product_url', SAMPLE_URL);
  await expect(page.locator('#yaaw-price-hint')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('#yaaw-current-price')).toContainText('100');
  await expect(page.locator('.yaaw-discount-chip.active')).toHaveAttribute('data-discount-pct', '10');
  await page.locator('#yaaw-alarm-price').fill('');
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator('#accordion')).toContainText('Hinweis-Produkt', { timeout: 10_000 });
});

test('discount chips adjust target price', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/core/control/suggestProductPrice.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        current_price: '50.00',
        currency: 'EUR',
        suggested_alarm: '45.00',
        cached: true,
      }),
    });
  });
  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await page.fill('#product_url', SAMPLE_URL);
  await expect(page.locator('.yaaw-discount-chip')).toHaveCount(3, { timeout: 8000 });
  await page.locator('.yaaw-discount-chip[data-discount-pct="20"]').click();
  await expect(page.locator('#yaaw-alarm-price')).toHaveValue('40.00');
});

test('save works when price lookup fails', async ({ page }) => {
  let addCalled = false;
  await page.route('**/core/control/suggestProductPrice.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, code: 'no_price' }),
    });
  });
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.route('**/core/control/addProduct.php', async (route) => {
    addCalled = true;
    const post = route.request().postDataJSON() as { priceAlarm?: unknown };
    expect(post.priceAlarm).toBeUndefined();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ title: 'Ohne Preis', price_pending: true }),
    });
  });
  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
  }, TEST_EMAIL);
  await page.goto('/list.html');
  await page.fill('#product_url', SAMPLE_URL);
  await expect(page.locator('#yaaw-price-hint-status')).toContainText('ohne Wunschpreis', { timeout: 8000 });
  await page.locator('#yaaw-alarm-price').fill('');
  await page.locator('form button[type="submit"]').click();
  await expect.poll(() => addCalled).toBe(true);
});