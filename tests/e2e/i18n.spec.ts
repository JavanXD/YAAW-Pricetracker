import { test, expect } from '@playwright/test';

const isBenignConsoleError = (text: string): boolean =>
  /google-analytics|analytics\.js|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
    text,
  );

test.beforeEach(async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
      throw new Error(`Console error: ${msg.text()}`);
    }
  });
});

test.describe('auto-detection from browser locale', () => {
  test.describe('de-DE', () => {
    test.use({ locale: 'de-DE' });

    test('loads German UI when no saved language', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.removeItem('yaaw_lang');
      });
      await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'de');
      await expect(page.locator('h1.yaaw-page-title')).toHaveText('Amazon Preis-Tracker');
    });
  });

  test.describe('en-US', () => {
    test.use({ locale: 'en-US' });

    test('loads English UI when no saved language', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.removeItem('yaaw_lang');
      });
      await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1.yaaw-page-title')).toHaveText('Amazon price tracker');
    });
  });
});

test('defaults to German UI on list when lang stored as de', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('yaaw_lang', 'de');
    localStorage.setItem('yaaw_user_email', 'i18n@example.com');
  });
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Noch keine Produkte in der Liste.', code: 'empty' }),
    });
  });
  await page.goto('/list.html', { waitUntil: 'networkidle' });
  await expect(page.locator('h1.yaaw-page-title')).toHaveText('Produktliste');
  await expect(page.locator('[data-yaaw-lang="de"]')).toHaveAttribute('aria-pressed', 'true');
});

test('switches to English and persists across reload', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('yaaw_user_email', 'i18n@example.com');
  });
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'No products in your list yet.', code: 'empty' }),
    });
  });
  await page.goto('/list.html', { waitUntil: 'networkidle' });
  await page.locator('[data-yaaw-lang="en"]').click();
  await expect(page.locator('h1.yaaw-page-title')).toHaveText('Product list');
  await expect(page.locator('.yaaw-page-lead-short a')).toHaveText('Add product');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-bs-toggle="offcanvas"]').click();
  await expect(page.locator('#yaawPrimaryNavTitle')).toHaveText('Menu');
  await expect(page.locator('#yaawPrimaryNav').getByRole('link', { name: 'Home' })).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('h1.yaaw-page-title')).toHaveText('Product list');
  const stored = await page.evaluate(() => localStorage.getItem('yaaw_lang'));
  expect(stored).toBe('en');
});

test('index and impressum show English chrome without German leftovers', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('yaaw_lang', 'en'));
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1.yaaw-page-title')).toHaveText('Amazon price tracker');
  await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
  await page.goto('/impressum.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1.yaaw-page-title')).toHaveText('Legal notice & privacy');
  await expect(page.locator('[data-i18n-lang="en"]')).not.toHaveClass(/d-none/);
});

test('shows English API error toast when Accept-Language is en', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('yaaw_lang', 'en');
    localStorage.setItem('yaaw_user_email', 'i18n@example.com');
  });
  await page.route('**/core/control/suggestProductPrice.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, code: 'no_price' }),
    });
  });
  await page.route('**/core/control/addProduct.php', async (route) => {
    const headers = route.request().headers();
    expect(headers['accept-language']).toBe('en');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'invalid_asin',
        error: 'Invalid Amazon product URL or ASIN. Please check the link.',
      }),
    });
  });
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });
  await page.goto('/list.html', { waitUntil: 'networkidle' });
  await page.locator('#product_url').fill('https://www.amazon.de/dp/B079QHMFWC/');
  const addWait = page.waitForResponse((res) => res.url().includes('addProduct.php'));
  await page.locator('.yaaw-add-form button[type="submit"]').click();
  const addRes = await addWait;
  expect(addRes.request().headers()['accept-language']).toBe('en');
  const addJson = await addRes.json();
  expect(addJson.code).toBe('invalid_asin');
  await expect(page.getByRole('alert')).toContainText('Invalid Amazon product URL', {
    timeout: 15_000,
  });
});