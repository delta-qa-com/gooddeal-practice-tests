import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: {
    // The GoodDeal demo store: free to use for practice, nothing in it is real.
    baseURL: process.env.GOODDEAL_URL ?? 'https://delta-qa.com/playground/',
    trace: 'on-first-retry',
  },
  retries: process.env.CI ? 1 : 0,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
