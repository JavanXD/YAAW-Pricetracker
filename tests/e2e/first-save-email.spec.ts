import { test, expect } from '@playwright/test';

const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';
const NEW_EMAIL = 'first-save@example.com';

test('guest can paste URL and is prompted for email on save', async ({ page }) => {
  let addBody: { email?: string } | null = null;
  await page.route('**/core/control/addProduct.php', async (route) => {
    addBody = route.request().postDataJSON() as { email?: string };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ title: 'Guest Produkt' }),
    });
  });
  await page.route('**/core/control/suggestProductPrice.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: false, code: 'no_price' }),
    });
  });
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.goto('/list.html#add');
  await page.fill('#product_url', SAMPLE_URL);
  await page.locator('.yaaw-add-form button[type="submit"]').click();
  await expect(page.locator('#yaawPromptModal')).toBeVisible({ timeout: 5000 });
  await page.locator('#yaawPromptInput').fill(NEW_EMAIL);
  await page.locator('#yaawPromptOk').click();
  await expect.poll(() => addBody?.email).toBe(NEW_EMAIL);
});