import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'alarm-edit@example.com';

test('inline alarm edit uses modal and updates list', async ({ page }) => {
  const products = [
    {
      TrackID: 42,
      ProductID: 9,
      ProductTitle: 'Test Produkt B079QHMFWC',
      ProductUrl: 'https://www.amazon.de/dp/B079QHMFWC/',
      ProductImage: '',
      ProductCode: 'EUR',
      PriceAlarm: 25,
      PriceStarted: 30,
      LatestPrice: 28,
      IsMuted: 0,
      IsFavorite: 0,
      Min: '24',
      Max: '35',
      AVG: '29',
    },
  ];

  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(products),
    });
  });

  let updatedAlarm = '';
  await page.route('**/core/control/updatePriceAlarm.php', async (route) => {
    const body = route.request().postDataJSON() as { priceAlarm: string };
    updatedAlarm = body.priceAlarm;
    products[0].PriceAlarm = parseFloat(body.priceAlarm);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, PriceAlarm: body.priceAlarm }),
    });
  });

  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await page.locator('[data-yaaw-action="edit-alarm"]').first().click();
  await expect(page.locator('#yaawPromptModal')).toBeVisible();
  await page.locator('#yaawPromptInput').fill('19.99');
  await page.locator('#yaawPromptOk').click();
  await expect.poll(() => updatedAlarm).toBe('19.99');
  await expect(page.locator('[data-yaaw-alarm-input="42"]')).toHaveValue('19.99', { timeout: 8000 });
});