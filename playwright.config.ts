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
    // #11, decision A (2026-12-12): run the suite against a PRODUCTION build, not `npm run dev`.
    //
    // Measured. Against `npm run dev` the i18n/PWA spec could never pass: @vite-pwa/nuxt has no
    // `devOptions`, so `/sw.js` and the web manifest exist only in a build, and cold routes spend the 30 s
    // per-test budget compiling. Against `.output` the same pages answer in 60-100 ms.
    //
    // This took two fixes to become possible. #18: the output used to be unbootable — `unhead` was copied
    // into `.output/server/node_modules` partially, and as the wrong major (root 3.1.1 while @unhead/vue
    // needed 2.1.15, which `npm ls` reported as `invalid` on three edges). Declaring `unhead@2.1.15` at the
    // root made Nitro copy the correct, complete package, and `node .output/server/index.mjs` now serves
    // `/`, `/es`, `/am` and `/sw.js`.
    command: 'npm run build && node .output/server/index.mjs',
    // Measured: without this the suite gets nuxt-security's `429 Too Many Requests` partway through, and the
    // affected tests fail with a locator that never resolves because the page is the limiter's response.
    // Scoped to the test server — production builds keep the limiter enabled.
    env: { E2E_NO_RATE_LIMIT: '1' },
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    // The build is ~2 min on this machine, then boot. This is the one cost of running against production.
    timeout: 300_000,
  },
})
