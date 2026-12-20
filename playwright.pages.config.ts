import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: ['pages.spec.ts', 'add-product-pages.spec.ts'],
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:8766',
    locale: 'de-DE',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'bash scripts/build-pages.sh && npx --yes http-server dist/pages -p 8766 -c-1',
    url: 'http://127.0.0.1:8766/index.html',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});