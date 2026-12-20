import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'smoke@example.com';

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

test('index.html login flow stores email and opens list', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });
  await page.addInitScript(() => localStorage.setItem('yaaw_lang', 'de'));
  await page.goto('/index.html');
  await expect(page.locator('h1')).toContainText('Preis-Tracker');
  await page.fill('#email', TEST_EMAIL);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL('**/list.html');
  const stored = await page.evaluate(() => localStorage.getItem('yaaw_user_email'));
  expect(stored).toBe(TEST_EMAIL);
});

test('list.html loads with mocked API and navbar toggle', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fulfill({ status: 405, body: '{}' });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
  }, TEST_EMAIL);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/list.html');
  await expect(page.locator('#yaaw-account-email')).toHaveText(TEST_EMAIL);

  const toggler = page.locator('.navbar-toggler');
  await toggler.click();
  await expect(page.locator('#yaawPrimaryNav')).toHaveClass(/show/);

  await page.locator('#add').scrollIntoViewIfNeeded();
  await expect(page.locator('#product_url')).toBeVisible();
});

test('impressum.html renders', async ({ page }) => {
  await page.goto('/impressum.html');
  await expect(page.locator('body')).toContainText('Impressum');
});