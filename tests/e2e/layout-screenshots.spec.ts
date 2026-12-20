import { test } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const PAGES: { name: string; path: string; setup?: (page: import('@playwright/test').Page) => Promise<void> }[] = [
  { name: 'index', path: '/index.html' },
  {
    name: 'list-empty',
    path: '/list.html',
    setup: async (page) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Noch keine Produkte in der Liste.', code: 'empty' }),
        });
      });
    },
  },
  {
    name: 'list-product',
    path: '/list.html',
    setup: async (page) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              TrackID: 42,
              ProductID: 7,
              ProductTitle: 'Beispiel Produkt für Layout',
              ProductUrl: 'https://www.amazon.de/dp/B079QHMFWC/',
              ProductImage: 'https://via.placeholder.com/120',
              ProductCode: 'EUR',
              PriceAlarm: '29.99',
              PriceStarted: '34.99',
              Max: '39.99',
              Min: '27.50',
              AVG: '33.10',
              IsFavorite: 0,
              IsMuted: 0,
            },
          ]),
        });
      });
    },
  },
  { name: 'impressum', path: '/impressum.html' },
  { name: 'download', path: '/download.html' },
];

const VIEWPORTS = [
  { label: 'desktop', width: 1280, height: 900 },
  { label: 'mobile', width: 390, height: 844 },
];

test.describe('layout screenshots (manual / CI artifact)', () => {
  test.skip(!process.env.YAAW_LAYOUT_SCREENSHOTS, 'set YAAW_LAYOUT_SCREENSHOTS=before|after');

  for (const vp of VIEWPORTS) {
    for (const pg of PAGES) {
      test(`${process.env.YAAW_LAYOUT_SCREENSHOTS}/${pg.name}-${vp.label}`, async ({ page }) => {
        const outDir = path.resolve(
          process.env.YAAW_LAYOUT_SCREENSHOT_DIR ||
            `/opt/cursor/artifacts/bootstrap-layout/${process.env.YAAW_LAYOUT_SCREENSHOTS}`,
        );
        fs.mkdirSync(outDir, { recursive: true });
        await page.setViewportSize({ width: vp.width, height: vp.height });
        if (pg.setup) {
          await pg.setup(page);
        }
        await page.goto(pg.path, { waitUntil: 'networkidle' });
        await page.screenshot({
          path: path.join(outDir, `${pg.name}-${vp.label}.png`),
          fullPage: true,
        });
      });
    }
  }
});