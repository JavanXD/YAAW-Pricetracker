import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testMatch: [
    '**/layout-screenshots.spec.ts',
    '**/mobile-first-screenshots.spec.ts',
    '**/ux-screenshots-v2.spec.ts',
  ],
  testIgnore: [],
});