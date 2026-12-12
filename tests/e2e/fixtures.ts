import { test as base, expect, type Page, type Locator } from '@playwright/test'

/**
 * Base test fixtures providing common utilities for E2E tests.
 * Extends Playwright's base test with page navigation helpers
 * and accessibility assertion utilities.
 */

interface TestFixtures {
  /** Auto teardown: no test uses this, it only exists to run cleanup after every test. */
  _swTeardown: undefined
  /** Navigate to a page and wait for it to be ready */
  navigateTo: (path: string) => Promise<void>
  /** Assert that an element has the expected accessible role */
  expectRole: (locator: Locator, role: string) => Promise<void>
  /** Assert that the page has no accessibility violations for landmarks */
  assertLandmarks: () => Promise<void>
  /** Assert that focus moves to the main content area after navigation */
  assertFocusOnMain: () => Promise<void>
  /** Assert that an aria-live region exists and contains expected text */
  assertAriaLive: (politeness: 'polite' | 'assertive', text?: string) => Promise<void>
  /** Tab through interactive elements and verify logical order */
  assertTabOrder: (selectors: string[]) => Promise<void>
}

export const test = base.extend<TestFixtures>({
  /**
   * Teardown that runs after EVERY test: unregister service workers and drop their caches.
   *
   * #20, decision A. The app registers a Workbox SW on every page load (`registerType: 'autoUpdate'`), and a
   * registered worker keeps answering navigations from its precache for the rest of the context's life. The
   * measured symptom was ugly: 27.4-i18n-pwa passes 22/22 when run alone, but in a full-suite run the three
   * tests AFTER the SW-registration test failed with `waiting for getByTestId('language-switcher')` — the app
   * never rendered, because the worker served something other than the page under test. A spec-file pass is
   * not evidence about the suite; this makes both true.
   */
  _swTeardown: [
    async ({ page }, use) => {
      await use(undefined)
      // Best-effort: the page may already be closed or navigating, and a teardown must never fail a test.
      await page
        .evaluate(async () => {
          if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations()
            await Promise.all(registrations.map((r) => r.unregister()))
          }
          if ('caches' in window) {
            const keys = await caches.keys()
            await Promise.all(keys.map((key) => caches.delete(key)))
          }
        })
        .catch(() => {})
    },
    { auto: true },
  ],

  navigateTo: async ({ page }, use) => {
    const navigate = async (path: string) => {
      await page.goto(path)
      await page.waitForLoadState('domcontentloaded')
      // Wait for HYDRATION, not just markup. `domcontentloaded` fires while the server-rendered HTML is
      // still inert, and a click landing in that window is swallowed — measured 2026-12-12, the language
      // switcher's `aria-expanded` stayed "false" after a click that landed pre-hydration, which read as
      // "the switcher is broken". Vue sets `__vue_app__` on `#__nuxt` when it mounts.
      //
      // Poll with `page.evaluate`, NOT `page.waitForFunction`: this app's CSP is
      // `script-src 'self' 'unsafe-inline'`, and waitForFunction's predicate is injected in a way CSP
      // rejects (`EvalError: Refused to evaluate a string as JavaScript`). evaluate goes through CDP and
      // is unaffected. `data-v-app` is NOT a usable CSS signal — Vue does not set it on this root.
      for (let attempt = 0; attempt < 100; attempt++) {
        const hydrated = await page.evaluate(() => {
          const el = document.querySelector('#__nuxt')
          return !!el && '__vue_app__' in el
        })
        if (hydrated) return
        await page.waitForTimeout(100)
      }
      throw new Error(`navigateTo: ${path} never hydrated (10s)`)
    }
    await use(navigate)
  },

  expectRole: async ({ page }, use) => {
    const checkRole = async (locator: Locator, role: string) => {
      await expect(locator).toHaveAttribute('role', role)
    }
    await use(checkRole)
  },

  assertLandmarks: async ({ page }, use) => {
    const check = async () => {
      const main = page.locator('main')
      await expect(main).toBeVisible()

      const nav = page.locator('nav')
      await expect(nav.first()).toBeVisible()

      const header = page.locator('header')
      await expect(header.first()).toBeVisible()

      const footer = page.locator('footer')
      await expect(footer.first()).toBeVisible()
    }
    await use(check)
  },

  assertFocusOnMain: async ({ page }, use) => {
    const check = async () => {
      const mainContent = page.locator('#main-content')
      await expect(mainContent).toBeFocused({ timeout: 500 })
    }
    await use(check)
  },

  assertAriaLive: async ({ page }, use) => {
    const check = async (politeness: 'polite' | 'assertive', text?: string) => {
      const liveRegion = page.locator(`[aria-live="${politeness}"]`)
      await expect(liveRegion.first()).toBeAttached()
      if (text) {
        await expect(liveRegion.first()).toContainText(text)
      }
    }
    await use(check)
  },

  assertTabOrder: async ({ page }, use) => {
    const check = async (selectors: string[]) => {
      for (const selector of selectors) {
        await page.keyboard.press('Tab')
        const focused = page.locator(selector)
        await expect(focused).toBeFocused()
      }
    }
    await use(check)
  },
})

export { expect }
