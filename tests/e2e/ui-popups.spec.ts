import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'ui-popups@example.com';
const ARTIFACT = '/opt/cursor/artifacts';

test.describe('CSS popups (toast + confirm)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/core/control/getProductList.php', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            TrackID: 5,
            ProductID: 6,
            ProductTitle: 'Fire TV Stick 4K',
            ProductUrl: 'https://www.amazon.de/dp/B079QHMFWC/',
            ProductImage: '',
            ProductCode: 'EUR',
            PriceAlarm: 25,
            PriceStarted: 39.99,
            IsMuted: 0,
            IsFavorite: 0,
            Min: '25',
            Max: '39.99',
            AVG: '32',
            LatestPrice: '29.99',
            Sparkline: [40, 32, 29.99],
          },
        ]),
      });
    });
  });

  test('mobile light: error toast on empty submit', async ({ page }) => {
    await page.addInitScript((email) => {
      localStorage.setItem('yaaw_user_email', email);
      localStorage.setItem('yaaw_theme', 'light');
    }, TEST_EMAIL);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/list.html');
    await page.locator('form.yaaw-add-form button[type="submit"]').click();
    await expect(page.locator('.yaaw-toast')).toBeVisible();
    await expect(page.locator('.yaaw-toast')).toContainText('Amazon-Produkt-URL');
    await page.screenshot({ path: `${ARTIFACT}/mobile-light-toast.png`, fullPage: true });
  });

  test('mobile dark: confirm modal for remove', async ({ page }) => {
    await page.addInitScript((email) => {
      localStorage.setItem('yaaw_user_email', email);
      localStorage.setItem('yaaw_theme', 'dark');
    }, TEST_EMAIL);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/list.html');
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
    await page.locator('[data-yaaw-action="remove"]').first().click();
    await expect(page.locator('#yaawConfirmModal')).toBeVisible();
    await expect(page.locator('#yaawConfirmBody')).toContainText('wirklich beenden');
    await page.screenshot({ path: `${ARTIFACT}/mobile-dark-confirm-modal.png`, fullPage: true });
    await page.locator('#yaawConfirmCancel').click();
    await expect(page.locator('#yaawConfirmModal')).not.toBeVisible();
  });
});