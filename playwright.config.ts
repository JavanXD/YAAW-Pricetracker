import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testIgnore: [
    '**/pages.spec.ts',
    '**/add-product-pages.spec.ts',
    '**/layout-screenshots.spec.ts',
    '**/mobile-first-screenshots.spec.ts',
    '**/ux-screenshots-v2.spec.ts',
    '**/ux-verification-screenshots.spec.ts',
  ],
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:8765',
    locale: 'de-DE',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'php -S 127.0.0.1:8765 -t .',
    url: 'http://127.0.0.1:8765/index.html',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});