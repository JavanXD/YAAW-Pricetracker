import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'marketplace@example.com';

test('accepts amazon.com URL in add form and shows USD hint', async ({ page }) => {
  const url = 'https://www.amazon.com/dp/B005ZAJTZ2/';
  await page.route('**/core/control/**', async (route) => {
    const href = route.request().url();
    if (href.includes('suggestProductPrice.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          current_price: '19.99',
          currency: 'USD',
          suggested_alarm: '17.99',
          cached: false,
        }),
      });
      return;
    }
    if (href.includes('getProductList.php')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }
    return route.continue();
  });

  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
  }, TEST_EMAIL);
  await page.goto('/list.html');
  await page.fill('#product_url', url);
  await expect(page.locator('#yaaw-price-hint')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('#yaaw-current-price')).toContainText('19,99');
  await expect(page.locator('#basic-price')).not.toContainText('€');
});