import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'entity-title@example.com';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';
const XSS_LITERAL = '<img src=x onerror=alert(1)>';

test('product title decodes entities and keeps XSS as plain text', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          TrackID: 3,
          ProductID: 8,
          ProductTitle: 'Fire&nbsp;TV&nbsp;Stick',
          ProductUrl: SAMPLE_URL,
          ProductImage: '',
          ProductCode: 'EUR',
          PriceAlarm: 10,
          PriceStarted: 12,
          IsMuted: 0,
          IsFavorite: 0,
          Min: '9',
          Max: '12',
          AVG: '10',
          LatestPrice: '9.5',
          Sparkline: [12, 9.5],
        },
        {
          TrackID: 4,
          ProductID: 9,
          ProductTitle: XSS_LITERAL,
          ProductUrl: SAMPLE_URL,
          ProductImage: '',
          ProductCode: 'EUR',
          PriceAlarm: 0,
          PriceStarted: 0,
          IsMuted: 0,
          IsFavorite: 0,
          Min: null,
          Max: null,
          AVG: null,
          LatestPrice: null,
          Sparkline: [],
        },
      ]),
    });
  });

  await page.addInitScript((email) => localStorage.setItem('yaaw_user_email', email), TEST_EMAIL);
  await page.goto('/list.html');
  await expect(page.locator('#accordion')).toContainText('Fire TV Stick');
  await expect(page.locator('#accordion')).not.toContainText('&nbsp;');
  await expect(page.locator('#accordion')).toContainText(XSS_LITERAL);
  await expect(page.locator('#accordion img[onerror]')).toHaveCount(0);
});