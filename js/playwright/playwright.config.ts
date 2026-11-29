import { defineConfig, devices } from '@playwright/test';
import { baseUrl } from '../shared/run.cjs';
import { viewport } from '../shared/data.cjs';

export default defineConfig({
  testDir: './tests',
  globalSetup: './vision-notice.ts',
  use: {
    // The GoodDeal demo store: free to use for practice, nothing in it is real. PLAYGROUND_URL points elsewhere.
    baseURL: baseUrl,
    trace: 'on-first-retry',
  },
  retries: process.env.CI ? 1 : 0,
  projects: [
    {
      name: 'chrome',
      // The Google Chrome installed on the machine, at screen density 1: the only density Vision takes.
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport, deviceScaleFactor: 1 },
    },
  ],
});
