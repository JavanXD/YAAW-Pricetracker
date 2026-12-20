import { test, expect } from '@playwright/test';

const TEST_EMAIL = 'charts-ux@example.com';

const SPARSE_DE = {
  TrackID: 12,
  ProductID: 34,
  ProductTitle: 'EUR Zweipunkt-Test (amazon.de)',
  ProductUrl: 'https://www.amazon.de/dp/B079QHMFWC/',
  ProductImage: '',
  ProductCode: 'EUR',
  PriceAlarm: 22,
  PriceStarted: 30,
  IsMuted: 0,
  IsFavorite: 1,
  Min: '22',
  Max: '30',
  AVG: '26',
  LatestPrice: '22',
  Sparkline: [30, 22],
};

const RICH_US = {
  TrackID: 13,
  ProductID: 35,
  ProductTitle: 'USD Mehrwochen-Test (amazon.com)',
  ProductUrl: 'https://www.amazon.com/dp/B005ZAJTZ2/',
  ProductImage: '',
  ProductCode: 'USD',
  PriceAlarm: 14,
  PriceStarted: 24.99,
  IsMuted: 0,
  IsFavorite: 0,
  Min: '12.5',
  Max: '24.99',
  AVG: '18.2',
  LatestPrice: '12.99',
  Sparkline: Array.from({ length: 28 }, (_, i) => 25 - Math.sin(i / 2.5) * 5 - i * 0.15),
};

function buildRichPoints(): { t: number; p: number }[] {
  const now = Date.now();
  return RICH_US.Sparkline.map((p, i) => ({
    t: now - (RICH_US.Sparkline.length - 1 - i) * 86400000 * 2,
    p: Number(p),
  }));
}

test('list page loads self-hosted chart module only', async ({ page }) => {
  const externalScripts: string[] = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (/gstatic\.com\/charts/i.test(url)) {
      externalScripts.push(url);
    }
    if (url.includes('getProductList.php')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([SPARSE_DE]),
      });
    }
    return route.continue();
  });

  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
  }, TEST_EMAIL);
  await page.goto('/list.html');

  await expect(page.locator('#accordion .yaaw-product-card')).toContainText('EUR Zweipunkt');
  await expect(page.getByRole('img', { name: 'Kurzverlauf der letzten Preise' })).toBeVisible();
  expect(externalScripts).toHaveLength(0);
  await expect(page.locator('#yaaw-list-toolbar')).toBeVisible();
});

test('detail chart renders SVG with range controls', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([SPARSE_DE]),
    });
  });

  const now = Date.now();
  await page.route('**/core/control/getProductPrices.php', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        points: [
          { t: now - 86400000 * 14, p: 30 },
          { t: now, p: 22 },
        ],
        cols: [],
        rows: [],
      }),
    });
  });

  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
  }, TEST_EMAIL);
  await page.goto('/list.html');
  await expect(page.locator('#accordion .yaaw-product-card')).toBeVisible();
  await page.locator('a[href="#collapse_12"]').click();
  await page.locator('[data-yaaw-action="chart"]').click();
  await expect(page.getByRole('img', { name: /Preisverlauf mit/ })).toBeVisible();
  await expect(page.getByRole('button', { name: '90 T' })).toHaveClass(/active/);
  await expect(page.locator('.yaaw-chart-badges')).toContainText('Tiefstpreis');
  await expect(page.locator('.yaaw-chart-badges')).toContainText('Höchstpreis');
});

test('dark mode toggle sets data-bs-theme', async ({ page }) => {
  await page.route('**/core/control/getProductList.php', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
  }, TEST_EMAIL);
  await page.goto('/list.html');
  await page.locator('[data-yaaw-theme-toggle]').first().click();
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
});

test('visual: sparse EUR + rich USD charts (light, dark, mobile)', async ({ page }) => {
  await page.route('**/core/control/**', async (route) => {
    const url = route.request().url();
    if (url.includes('getProductList.php')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([SPARSE_DE, RICH_US]),
      });
      return;
    }
    if (url.includes('getProductPrices.php')) {
      let body: { ProductID?: number } = {};
      try {
        body = (route.request().postDataJSON() as { ProductID?: number }) ?? {};
      } catch {
        body = {};
      }
      const now = Date.now();
      if (body?.ProductID === 34) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            points: [
              { t: now - 86400000 * 12, p: 30 },
              { t: now, p: 22 },
            ],
            cols: [],
            rows: [],
          }),
        });
        return;
      }
      if (body?.ProductID === 35) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            points: buildRichPoints(),
            cols: [],
            rows: [],
          }),
        });
        return;
      }
    }
    return route.continue();
  });

  await page.addInitScript((email) => {
    localStorage.setItem('yaaw_user_email', email);
    localStorage.setItem('yaaw_lang', 'de');
    localStorage.setItem('yaaw_theme', 'light');
  }, TEST_EMAIL);

  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/list.html');
  await page.locator('a[href="#collapse_12"]').click();
  await page.locator('#card_12 [data-yaaw-action="chart"]').click();
  await expect(page.getByRole('img', { name: /Preisverlauf mit 2 Messpunkten/ })).toBeVisible({
    timeout: 10_000,
  });
  await page.locator('a[href="#collapse_13"]').click();
  await page.locator('#card_13 [data-yaaw-action="chart"]').click();
  await expect(page.getByRole('img', { name: /Preisverlauf mit 28 Messpunkten/ })).toBeVisible({
    timeout: 10_000,
  });

  await page.screenshot({ path: '/opt/cursor/artifacts/list-desktop-light.png', fullPage: true });
  await page.locator('[data-yaaw-theme-toggle]').first().click();
  await page.screenshot({ path: '/opt/cursor/artifacts/list-desktop-dark.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 1200 });
  await page.screenshot({ path: '/opt/cursor/artifacts/list-mobile-dark.png', fullPage: true });
});