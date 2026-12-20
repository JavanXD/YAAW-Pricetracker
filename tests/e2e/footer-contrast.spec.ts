import { test, expect } from '@playwright/test';

const FOOTER_PAGES = [
  { path: '/index.html', name: 'index' },
  {
    path: '/list.html',
    name: 'list',
    setup: async (page: import('@playwright/test').Page) => {
      await page.addInitScript(() => localStorage.setItem('yaaw_user_email', 'contrast@example.com'));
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

const VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '1280', width: 1280, height: 900 },
];

const isBenignConsoleError = (text: string): boolean =>
  /google-analytics|analytics\.js|googletagmanager|net::ERR_FAILED|Failed to load resource/i.test(text);

test.beforeEach(async ({ page }) => {
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !isBenignConsoleError(msg.text())) {
      throw new Error(`Console error: ${msg.text()}`);
    }
  });
  await page.route('https://www.google-analytics.com/**', (route) => route.abort());
});

for (const vp of VIEWPORTS) {
  test.describe(`footer contrast ${vp.label}px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const pg of FOOTER_PAGES) {
      test(`${pg.name} footer links meet WCAG AA on dark bar`, async ({ page }) => {
        if (pg.setup) {
          await pg.setup(page);
        }
        await page.goto(pg.path, { waitUntil: 'domcontentloaded' });

        const ratios = await page.evaluate(() => {
          const parse = (css: string): [number, number, number] | null => {
            const hex = css.match(/#([0-9a-f]{6})/i);
            if (hex) {
              const n = parseInt(hex[1], 16);
              return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
            }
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

          const footer = document.querySelector('footer.footer');
          if (!footer) {
            return { error: 'no footer' };
          }
          const bg = parse(getComputedStyle(footer).backgroundColor);
          if (!bg) {
            return { error: 'no footer bg' };
          }

          const links = Array.from(footer.querySelectorAll('a.footer-link'));
          return {
            bg,
            items: links.map((a) => {
              const fg = parse(getComputedStyle(a).color);
              return {
                text: (a.textContent || '').trim() || 'icon',
                ratio: fg ? contrast(fg, bg) : 0,
              };
            }),
          };
        });

        expect(ratios).not.toHaveProperty('error');
        if ('items' in ratios && ratios.items) {
          for (const item of ratios.items) {
            expect(item.ratio, `${pg.name} link "${item.text}"`).toBeGreaterThanOrEqual(4.5);
          }
        }
      });
    }
  });
}

test.describe('login row mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('email input stacks above full-width Anmelden button', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    const input = page.locator('#email');
    const button = page.locator('form button[type="submit"]');
    const inputBox = await input.boundingBox();
    const btnBox = await button.boundingBox();
    expect(inputBox).not.toBeNull();
    expect(btnBox).not.toBeNull();
    if (inputBox && btnBox) {
      expect(btnBox.y).toBeGreaterThanOrEqual(inputBox.y + inputBox.height - 2);
      expect(btnBox.width).toBeGreaterThanOrEqual(inputBox.width * 0.95);
    }
  });
});