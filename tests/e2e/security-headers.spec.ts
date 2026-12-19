import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('root htaccess documents security headers for production', () => {
  const htaccess = readFileSync(join(process.cwd(), '.htaccess'), 'utf8');
  expect(htaccess).toContain('Content-Security-Policy');
  expect(htaccess).toContain('X-Content-Type-Options');
  expect(htaccess).toContain('frame-ancestors');
  expect(htaccess).not.toContain('UA-96275605-1');
  expect(htaccess).not.toContain('gstatic.com');
});

test('list.html source does not reference Google Charts loader', () => {
  const html = readFileSync(join(process.cwd(), 'list.html'), 'utf8');
  expect(html).not.toContain('gstatic.com/charts');
});

test('index page does not load legacy Universal Analytics', async ({ page }) => {
  const gaRequests: string[] = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (/google-analytics\.com|analytics\.js/i.test(url)) {
      gaRequests.push(url);
    }
    return route.continue();
  });
  await page.goto('/index.html');
  expect(gaRequests).toHaveLength(0);
});