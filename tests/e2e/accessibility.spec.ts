import { test, expect } from '@playwright/test';

const LANDMARK_PAGES = [
  { path: '/index.html', name: 'index' },
  { path: '/impressum.html', name: 'impressum' },
  {
    path: '/list.html',
    name: 'list',
    setup: async (page: import('@playwright/test').Page) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'a11y@example.com'));
      await page.route('**/core/control/getProductList.php', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Noch keine Produkte in der Liste.', code: 'empty' }),
        });
      });
    },
  },
];

const isBenignConsoleError = (text: string): boolean =>
  /google-analytics|analytics\.js|googletagmanager|gstatic\.com\/charts|net::ERR_FAILED|Failed to load resource/i.test(
    text,
  );

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('yaaw_lang', 'de'));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
      throw new Error(`Console error: ${msg.text()}`);
    }
  });
  await page.route('https://www.google-analytics.com/**', (route) => route.abort());
});

for (const pg of LANDMARK_PAGES) {
  test(`${pg.name} has document landmarks and skip link`, async ({ page }) => {
    if (pg.setup) {
      await pg.setup(page);
    }
    await page.goto(pg.path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header')).toHaveCount(1);
    await expect(page.locator('main#main-content')).toHaveCount(1);
    await expect(page.locator('footer.footer')).toHaveCount(1);
    await expect(page.locator('a.yaaw-skip-link[href="#main-content"]')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  });
}

test('index has single h1 and logical heading order', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main h1')).toHaveCount(1);
  const levels = await page.locator('main :is(h1,h2,h3,h4)').evaluateAll((nodes) =>
    nodes.map((n) => Number(n.tagName.substring(1))),
  );
  let prev = 0;
  for (const level of levels) {
    if (prev > 0) {
      expect(level - prev).toBeLessThanOrEqual(1);
    }
    prev = level;
  }
});

test('impressum heading hierarchy does not skip levels', async ({ page }) => {
  await page.goto('/impressum.html', { waitUntil: 'domcontentloaded' });
  const levels = await page.locator('main :is(h1,h2,h3,h4)').evaluateAll((nodes) =>
    nodes.map((n) => Number(n.tagName.substring(1))),
  );
  expect(levels[0]).toBe(1);
  let prev = 0;
  for (const level of levels) {
    if (prev > 0) {
      expect(level - prev).toBeLessThanOrEqual(1);
    }
    prev = level;
  }
});

test('keyboard focus ring is visible on primary control', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await page.keyboard.press('Tab');
  const skipFocused = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el?.classList.contains('yaaw-skip-link') ?? false;
  });
  expect(skipFocused).toBe(true);
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) {
      return '';
    }
    return getComputedStyle(el).outlineStyle;
  });
  expect(outline).not.toBe('none');
});

test('Anmelden primary button meets WCAG AA contrast', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  const ratio = await page.evaluate(() => {
    const parse = (css: string): [number, number, number] | null => {
      const m = css.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (m) {
        return [Number(m[1]), Number(m[2]), Number(m[3])];
      }
      return null;
    };
    const lum = (r: number, g: number, b: number) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const contrast = (fg: [number, number, number], bg: [number, number, number]) => {
      const L1 = lum(...fg);
      const L2 = lum(...bg);
      const hi = Math.max(L1, L2);
      const lo = Math.min(L1, L2);
      return (hi + 0.05) / (lo + 0.05);
    };
    const btn = document.querySelector('.yaaw-login-submit');
    if (!btn) {
      return 0;
    }
    const fg = parse(getComputedStyle(btn).color);
    const bg = parse(getComputedStyle(btn).backgroundColor);
    if (!fg || !bg) {
      return 0;
    }
    return contrast(fg, bg);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('login form has no decorative email icon addon', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.yaaw-login-form .input-group-text')).toHaveCount(0);
});

test('muted helper text meets contrast on surface', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  const ratio = await page.evaluate(() => {
    const parse = (css: string): [number, number, number] | null => {
      const m = css.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (m) {
        return [Number(m[1]), Number(m[2]), Number(m[3])];
      }
      return null;
    };
    const lum = (r: number, g: number, b: number) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const contrast = (fg: [number, number, number], bg: [number, number, number]) => {
      const L1 = lum(...fg);
      const L2 = lum(...bg);
      const hi = Math.max(L1, L2);
      const lo = Math.min(L1, L2);
      return (hi + 0.05) / (lo + 0.05);
    };
    const el = document.getElementById('email-help');
    const panel = document.querySelector('.yaaw-main-panel');
    if (!el || !panel) {
      return 0;
    }
    const fg = parse(getComputedStyle(el).color);
    const bg = parse(getComputedStyle(panel).backgroundColor);
    if (!fg || !bg) {
      return 0;
    }
    return contrast(fg, bg);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('index navbar marks current page and exposes accessible menu toggle', async ({ page }) => {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  const current = page.locator('.yaaw-navbar-nav a[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText(/Start/);
  const toggler = page.locator('.navbar-toggler[aria-controls="yaawPrimaryNav"]');
  await expect(toggler).toHaveAttribute('aria-label', /Hauptmenü/);
});

test.describe('mobile navbar offcanvas', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('menu opens with labeled offcanvas panel', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('.navbar-toggler').click();
    const panel = page.locator('#yaawPrimaryNav');
    await expect(panel).toHaveClass(/show/);
    await expect(page.locator('#yaawPrimaryNavTitle')).toHaveText('Menü');
    const togglerBox = await page.locator('.navbar-toggler').boundingBox();
    expect(togglerBox).not.toBeNull();
    if (togglerBox) {
      expect(togglerBox.width).toBeGreaterThanOrEqual(44);
      expect(togglerBox.height).toBeGreaterThanOrEqual(44);
    }
  });
});