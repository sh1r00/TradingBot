import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  // `open: 'never'` is not cosmetic. The default ('on-failure') starts a report server and WAITS after a
  // failing run — measured 2026-12-12: `npm test` printed "Serving HTML report at http://localhost:64918.
  // Press Ctrl+C to quit." and never exited, so the run that reported 79 failures also had no exit code and
  // looked like a hang. The report is still written to playwright-report/; it just no longer holds the process.
  reporter: [['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    // Measured cold start on this machine: 36s before :3000 answers, and the first page request compiles more on
    // top of that. The 60s default leaves no margin, so the suite failed with "Timed out waiting 60000ms from
    // config.webServer" and looked like a broken feature rather than a slow boot.
    timeout: 180_000,
  },
})
