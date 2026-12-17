import { test, expect } from '@playwright/test';

const PAGES = ['/index.html', '/impressum.html'];

const isBenignConsoleError = (text: string): boolean =>
  /google-analytics|analytics\.js|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
    text,
  );

test.beforeEach(async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
      throw new Error(`Console error: ${msg.text()}`);
    }
  });
  await page.route('https://www.google-analytics.com/**', (route) => route.abort());
});

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('no horizontal overflow on static pages', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth - doc.clientWidth;
      });
      expect(overflow, `${path} should not scroll horizontally`).toBeLessThanOrEqual(1);
    }
  });

  test('list page fits viewport width', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'layout@example.com'));
    await page.route('**/core/control/getProductList.php', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Empty.' }),
      });
    });
    await page.goto('/list.html', { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});