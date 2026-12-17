import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'pages-smoke@example.com';
const API_HOST = 'https://www.yaaw.de';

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

test('GitHub Pages build uses remote API base and POSTs cross-origin', async ({ page }) => {
  let seenOrigin: string | undefined;
  await page.route(`${API_HOST}/core/control/getProductList.php`, async (route) => {
    const req = route.request();
    seenOrigin = req.headers()['origin'];
    if (req.method() !== 'POST') {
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

  await page.goto('/list.html');
  await expect(page.locator('#yaaw-account-email')).toHaveText(TEST_EMAIL);

  const apiBase = await page.evaluate(() => (window as unknown as { YAAW_CONFIG?: { API_BASE?: string } }).YAAW_CONFIG?.API_BASE);
  expect(apiBase).toBe(API_HOST);
  expect(seenOrigin).toBeTruthy();
});