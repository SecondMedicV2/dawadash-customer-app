import { defineConfig, devices } from 'playwright/test';

// PORT=<number> when another copy of these tests is already using 3333.
const PORT = Number(process.env.PORT || 3333);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'node e2e/server.mjs web-dist',
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'chromium',
      use: devices['Desktop Chrome'],
    },
  ],
});
