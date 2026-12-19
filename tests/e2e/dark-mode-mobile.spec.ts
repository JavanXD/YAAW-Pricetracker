import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'dark-mobile@example.com';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';
const ARTIFACT = '/opt/cursor/artifacts';

test.beforeEach(async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          TrackID: 2,
          ProductID: 3,
          ProductTitle: 'Fire&nbsp;TV&nbsp;Stick 4K Test',
          ProductUrl: SAMPLE_URL,
          ProductImage: '',
          ProductCode: 'EUR',
          PriceAlarm: 40,
          PriceStarted: 59.99,
          IsMuted: 0,
          IsFavorite: 0,
          Min: '40',
          Max: '59.99',
          AVG: '50',
          LatestPrice: '59.99',
          Sparkline: [60, 55, 59.99],
        },
      ]),
    });
  });
  await page.route('**/core/control/suggestProductPrice.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        current_price: '49.99',
        currency: 'EUR',
        suggested_alarm: '44.99',
        cached: false,
      }),
    });
  });
});

test('mobile dark: list with decoded title and open price hint', async ({ page }) => {
  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_theme', 'dark');
  }, TEST_EMAIL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/list.html');
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
  await expect(page.locator('#accordion')).toContainText('Fire TV Stick 4K Test');
  await expect(page.locator('#yaaw-price-hint')).toHaveClass(/d-none/);
  await page.fill('#product_url', SAMPLE_URL);
  await expect(page.locator('#yaaw-price-hint')).toBeVisible({ timeout: 10_000 });
  const hintBg = await page.locator('#yaaw-price-hint').evaluate((el) => {
    return getComputedStyle(el).backgroundColor;
  });
  expect(hintBg).not.toBe('rgb(255, 255, 255)');
  await page.screenshot({ path: `${ARTIFACT}/mobile-dark-list-hint.png`, fullPage: true });
});

test('mobile light list screenshot', async ({ page }) => {
  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_theme', 'light');
  }, TEST_EMAIL);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/list.html');
  await page.screenshot({ path: `${ARTIFACT}/mobile-light-list.png`, fullPage: true });
});

test('mobile dark index and impressum', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('yaaw_theme', 'dark'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  await page.screenshot({ path: `${ARTIFACT}/mobile-dark-index.png`, fullPage: true });
  await page.goto('/impressum.html');
  await page.screenshot({ path: `${ARTIFACT}/mobile-dark-impressum.png`, fullPage: true });
});