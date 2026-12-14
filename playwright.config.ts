import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:19002',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'pnpm exec vite preview --host 127.0.0.1 --port 19002 --strictPort', url: 'http://127.0.0.1:19002', reuseExistingServer: false },
    { command: 'pnpm --filter @lamassu/mfe-poc-service exec vite preview --host 127.0.0.1 --port 19010 --strictPort', url: 'http://127.0.0.1:19010/remoteEntry.js', reuseExistingServer: false },
  ],
});
