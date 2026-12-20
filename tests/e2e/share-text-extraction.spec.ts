import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'share-text@example.com';
const SHARE_TEXT_DE =
  'Schau dir das an: https://www.amazon.de/dp/B079QHMFWC/?tag=example — tolles Produkt';
const EXTRACTED = 'https://www.amazon.de/dp/B079QHMFWC/?tag=example';

test('list normalizes Amazon URL from German share text on input', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  let quoted = '';
  await page.route('**/core/control/suggestProductPrice.php', async (route) => {
    const body = route.request().postDataJSON() as { product_url: string };
    quoted = body.product_url;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, code: 'no_price' }),
    });
  });
  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await page.fill('#product_url', SHARE_TEXT_DE);
  await expect.poll(() => quoted, { timeout: 8000 }).toContain('amazon.de/dp/B079QHMFWC');
  await expect(page.locator('#product_url')).toHaveValue(EXTRACTED);
});

test('index quick add forwards extracted URL to list', async ({ page }) => {
  await page.goto('/index.html');
  await page.fill('#index_product_url', SHARE_TEXT_DE);
  await page.locator('#index-go-add').click();
  await expect(page).toHaveURL(/list\.html#add/);
  await expect(page.locator('#product_url')).toHaveValue(EXTRACTED, { timeout: 5000 });
});