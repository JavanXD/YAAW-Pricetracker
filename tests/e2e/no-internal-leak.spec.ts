import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'no-leak@example.com';

test('list UI and API mocks contain no internal provider names', async ({ page }) => {
  await page.route('**/core/control/**', async (route) => {
    const url = route.request().url();
    if (url.includes('getProductList.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            TrackID: 1,
            ProductID: 2,
            ProductTitle: 'Amazon Echo Dot (5. Gen.)',
            ProductUrl: 'https://www.amazon.de/dp/B09B8X9RGM/',
            ProductImage: '',
            ProductCode: 'EUR',
            PriceAlarm: 30,
            PriceStarted: 49.99,
            IsMuted: 0,
            IsFavorite: 0,
            Min: '30',
            Max: '49.99',
            AVG: '40',
            LatestPrice: '34.99',
            Sparkline: [50, 40, 34.99],
          },
        ]),
      });
      return;
    }
    if (url.includes('suggestProductPrice.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          current_price: '34.99',
          currency: 'EUR',
          suggested_alarm: '31.49',
          cached: true,
        }),
      });
      return;
    }
    return route.continue();
  });

  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
  }, TEST_EMAIL);
  await page.goto('/list.html');
  const bodyText = (await page.locator('body').innerText()).toLowerCase();
  expect(bodyText).not.toContain('apify');
  expect(bodyText).not.toContain('secrets.php');
  expect(bodyText).not.toContain('cronjob');

  await page.fill('#product_url', 'https://www.amazon.de/dp/B09B8X9RGM/');
  await expect(page.locator('#yaaw-price-hint-status')).toContainText('Zwischenspeicher', { timeout: 8000 });
});