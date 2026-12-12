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
    // Still `npm run dev` — #11 (decision A: run against a production build) is BLOCKED, measured 2026-12-12:
    // a clean `npm run build` completes (exit 0) but the output cannot boot. `.output/server/chunks/_/nitro.mjs`
    // imports `unhead`, which Nitro never traced into `.output/server/node_modules`:
    //   Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/.output/server/node_modules/unhead/dist/index.mjs'
    // `npx nuxi preview` fails identically, so it is the build output, not the launch command. Fixing that is
    // ledger #18; until then a build-backed webServer would only make every run fail at startup.
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    // Measured cold start on this machine: 36 s before :3000 answers, and the first page request compiles more
    // on top. The 60 s default leaves no margin and made the suite look like a broken feature.
    timeout: 180_000,
  },
})
