import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(process.env.CI);
const isLive = process.env.E2E_MODE === 'live';
const hasSystemChrome =
  process.platform === 'win32' &&
  fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: 1,
  reporter: isCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHANNEL
          ? { channel: process.env.PLAYWRIGHT_CHANNEL }
          : !isCi && hasSystemChrome
            ? { channel: 'chrome' }
            : {}),
      },
    },
  ],
  ...(isLive
    ? {}
    : {
        webServer: {
          command: 'node e2e/serve-web.mjs',
          url: 'http://127.0.0.1:4200',
          reuseExistingServer: !isCi,
          timeout: 30_000,
        },
      }),
});
