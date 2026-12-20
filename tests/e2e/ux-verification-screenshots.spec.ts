import { test, expect } from '@playwright/test';

const OUT = '/opt/cursor/artifacts';
const SAMPLE_URL = 'https://www.amazon.de/dp/B079QHMFWC/';
const EMAIL = 'screenshots@example.com';

for (const lang of ['de', 'en'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`verify UX ${lang} ${theme} mobile list add flow`, async ({ page }) => {
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      });
      await page.route('**/core/control/suggestProductPrice.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            current_price: '42.90',
            currency: 'EUR',
            cached: false,
          }),
        });
      });
      await page.addInitScript(
        ({ email, language, themeName }) => {
          localStorage.setItem('yaaw_user_email', email);
          localStorage.setItem('yaaw_lang', language);
          localStorage.setItem('yaaw_theme', themeName);
        },
        { email: EMAIL, language: lang, themeName: theme },
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/list.html#add');
      await page.fill('#product_url', SAMPLE_URL);
      await expect(page.locator('#yaaw-price-hint')).toBeVisible({ timeout: 8000 });
      await page.screenshot({
        path: `${OUT}/yaaw-list-add-${lang}-${theme}-mobile.png`,
        fullPage: true,
      });
    });
  }
}

test('verify index quick add desktop DE', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('yaaw_lang', 'de'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/index.html');
  await page.screenshot({ path: `${OUT}/yaaw-index-quick-add-de-light-desktop.png`, fullPage: true });
});

test('verify index quick add desktop EN', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('yaaw_lang', 'en'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/index.html');
  await page.screenshot({ path: `${OUT}/yaaw-index-quick-add-en-light-desktop.png`, fullPage: true });
});