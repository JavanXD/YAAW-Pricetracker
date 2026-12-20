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
      localStorage.setItem('yaaw_lang', 'de');
      localStorage.setItem('yaaw_theme', 'light');
    }, TEST_EMAIL);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/list.html');
    await page.locator('form.yaaw-add-form').scrollIntoViewIfNeeded();
    await page.locator('form.yaaw-add-form button[type="submit"]').click();
    const toast = page.locator('.yaaw-toast.show');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('Amazon-Produkt-URL');
    const toastOpacity = await toast.evaluate((el) => getComputedStyle(el).opacity);
    expect(parseFloat(toastOpacity)).toBeGreaterThan(0.95);
    await page.screenshot({ path: `${ARTIFACT}/mobile-light-toast.png`, fullPage: false });
  });

  test('mobile dark: error toast on empty submit', async ({ page }) => {
    await page.addInitScript((email) => {
      localStorage.setItem('yaaw_user_email', email);
      localStorage.setItem('yaaw_lang', 'de');
      localStorage.setItem('yaaw_theme', 'dark');
    }, TEST_EMAIL);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/list.html');
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
    await page.locator('form.yaaw-add-form').scrollIntoViewIfNeeded();
    await page.locator('form.yaaw-add-form button[type="submit"]').click();
    const toast = page.locator('.yaaw-toast.show');
    await expect(toast).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT}/mobile-dark-toast.png`, fullPage: false });
  });

  test('mobile dark: confirm modal for remove', async ({ page }) => {
    await page.addInitScript((email) => {
      localStorage.setItem('yaaw_user_email', email);
      localStorage.setItem('yaaw_lang', 'de');
      localStorage.setItem('yaaw_theme', 'dark');
    }, TEST_EMAIL);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/list.html');
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
    await page.locator('[data-yaaw-action="remove"]').first().click();
    const modal = page.locator('#yaawConfirmModal.show');
    await expect(modal).toBeVisible();
    await page.locator('#yaawConfirmModal').evaluate((el) => {
      return new Promise<void>((resolve) => {
        if (getComputedStyle(el).opacity === '1') {
          resolve();
          return;
        }
        el.addEventListener('shown.bs.modal', () => resolve(), { once: true });
        setTimeout(resolve, 200);
      });
    });
    const layers = await page.evaluate(() => {
      const modalEl = document.querySelector('#yaawConfirmModal');
      const backdrop = document.querySelector('.modal-backdrop');
      const content = document.querySelector('#yaawConfirmModal .yaaw-dialog-content');
      return {
        modalOpacity: modalEl ? getComputedStyle(modalEl).opacity : '',
        modalZ: modalEl ? getComputedStyle(modalEl).zIndex : '',
        backdropZ: backdrop ? getComputedStyle(backdrop).zIndex : '',
        contentBg: content ? getComputedStyle(content).backgroundColor : '',
        contentOpacity: content ? getComputedStyle(content).opacity : '',
      };
    });
    expect(parseFloat(layers.modalOpacity)).toBeGreaterThan(0.99);
    expect(parseInt(layers.modalZ, 10)).toBeGreaterThan(parseInt(layers.backdropZ, 10));
    expect(layers.contentBg).toMatch(/rgb\(28, 33, 40\)/);
    expect(parseFloat(layers.contentOpacity)).toBeGreaterThan(0.99);
    await expect(page.locator('#yaawConfirmBody')).toContainText('wirklich beenden');
    await page.screenshot({ path: `${ARTIFACT}/mobile-dark-confirm-modal.png`, fullPage: false });
    await page.locator('#yaawConfirmCancel').click();
    await expect(page.locator('#yaawConfirmModal')).not.toBeVisible();
  });
});