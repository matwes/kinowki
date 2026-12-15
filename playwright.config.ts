import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  updateSnapshots: 'none',
  use: {
    baseURL: 'http://localhost:4210',
    browserName: 'chromium',
    serviceWorkers: 'block',
    viewport: { width: 1540, height: 940 },
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
