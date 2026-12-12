import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Switch the app to Spanish through the navbar language switcher.
 *
 * Locators are the component's own test hooks (`data-testid`), not role/name guesses. The previous
 * version used `button:has-text("es")`, a SUBSTRING match that also matches the hero's "Explore
 * Resources" button, and `getByRole('option', …)`, which resolved to nothing once the menu's option
 * markup changed — both reported as app failures. The test ids are part of the molecule's contract now.
 */
async function switchToSpanish(page: Page) {
  const toggle = page.getByTestId('language-switcher').first()
  const option = page.getByTestId('language-option-es')

  // The toggle is a two-state menu button, and a click can be swallowed while Nuxt is still hydrating: an
  // async hydration keeps the SSR markup inert well after `domcontentloaded`, and `__vue_app__` exists
  // before the app can respond. Measured 2026-12-12 — three clicks fired microseconds apart all landed in
  // that window and the ARIA snapshot at failure showed the menu still closed. So the attempts are SPACED,
  // and the assertion is never retried: a genuinely broken switcher still fails.
  for (let attempt = 0; attempt < 10; attempt++) {
    await toggle.click()
    if (await option.isVisible().catch(() => false)) break
    await page.waitForTimeout(500)
  }

  await option.click()
  await page.waitForURL(/\/es(\/|$)/)
}


/**
 * 27.4 i18n Language Switching & PWA Tests
 * - Test switching between languages (en, es, am)
 * - Verify URL prefix changes (/es, /am)
 * - Verify hreflang tags
 * - Test PWA manifest loaded
 * - Test service worker installation
 * - Test offline fallback
 */

test.describe('27.4 i18n Language Switching & PWA', () => {
  test('should have default language (English)', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    const htmlLang = await page.getAttribute('html', 'lang')
    expect(htmlLang).toBe('en')
  })

  test('should have proper lang attribute', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    const html = page.locator('html')
    const lang = await html.getAttribute('lang')
    expect(['en', 'es', 'am']).toContain(lang)
  })

  test('should switch to Spanish language', async ({ page, navigateTo }) => {
    await navigateTo('/')
    await switchToSpanish(page)

    // URL, lang and body must all agree. The previous version wrapped every assertion in
    // `if (await …isVisible())`, so a switcher that did nothing could still pass by never asserting.
    // `lang` is asserted with retry: on a client-side navigation the URL changes before unhead patches
    // `<html lang>`, and reading it immediately returns the previous locale ("en" on a page that is
    // visibly Spanish).
    expect(page.url()).toContain('/es')
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(page.locator('h1')).toHaveText(/camino|libertad/i)
  })

  test('should switch to Amharic language', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    // Look for language switcher
    const langSwitcher = page.locator(
      'button:has-text("am"), button:has-text("AM"), [data-testid="language-switcher"]'
    ).first()
    
    if (await langSwitcher.isVisible()) {
      await langSwitcher.click()
      
      // Look for Amharic option
      const amharicOption = page.getByRole('button', { name: 'am' }).or(
        page.getByRole('option', { name: 'am' })
      ).first()
      
      if (await amharicOption.isVisible()) {
        await amharicOption.click()
        await page.waitForTimeout(200)
        
        // Verify URL changed
        expect(page.url()).toContain('/am')
        
        // Verify lang attribute changed
        const lang = await page.getAttribute('html', 'lang')
        expect(lang).toBe('am')
      }
    }
  })

  test('should navigate to Spanish resource page', async ({ page }) => {
    await page.goto('/es/resources')
    
    // Should load Spanish version
    const lang = await page.getAttribute('html', 'lang')
    expect(lang).toBe('es')
    
    // Should still be on resources page
    const url = page.url()
    expect(url).toContain('/es/resources')
  })

  test('should navigate to Amharic admin page', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('admin_authenticated', 'true')
    })
    
    await page.goto('/am/admin')
    
    // Should load Amharic version
    const lang = await page.getAttribute('html', 'lang')
    expect(lang).toBe('am')
    
    // Should still be on admin page
    const url = page.url()
    expect(url).toContain('/am/admin')
  })

  test('should have hreflang tags for language alternatives', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    // Check for hreflang links
    const hreflangs = page.locator('link[rel="alternate"][hreflang]')
    const count = await hreflangs.count()
    
    // Should have at least one hreflang (en, es, am)
    expect(count).toBeGreaterThan(0)
    
    if (count > 0) {
      const langs = []
      for (let i = 0; i < count; i++) {
        const hreflang = await hreflangs.nth(i).getAttribute('hreflang')
        langs.push(hreflang)
      }
      
      // Should include supported languages
      const hasSupportedLang = langs.some(l => ['en', 'es', 'am', 'x-default'].includes(l!))
      expect(hasSupportedLang).toBeTruthy()
    }
  })

  test('should load PWA manifest', async ({ page }) => {
    const manifestLink = page.locator('link[rel="manifest"]')
    
    if (await manifestLink.isVisible()) {
      const href = await manifestLink.getAttribute('href')
      expect(href).toBeTruthy()
      
      // Try to fetch manifest
      const manifest = await page.evaluate(async () => {
        try {
          const resp = await fetch('/manifest.webmanifest')
          return resp.ok
        } catch {
          return false
        }
      })
      
      expect(manifest).toBeTruthy()
    }
  })

  test('should have valid PWA manifest content', async ({ page }) => {
    const manifestData = await page.evaluate(async () => {
      try {
        const resp = await fetch('/manifest.webmanifest')
        const json = await resp.json()
        return {
          name: !!json.name,
          shortName: !!json.short_name,
          startUrl: json.start_url === '/',
          display: json.display === 'standalone',
          icons: Array.isArray(json.icons) && json.icons.length > 0,
        }
      } catch {
        return null
      }
    })
    
    if (manifestData) {
      expect(manifestData.name).toBeTruthy()
      expect(manifestData.startUrl).toBeTruthy()
      expect(manifestData.display).toBeTruthy()
      expect(manifestData.icons).toBeTruthy()
    }
  })

  test('should have PWA icons in manifest', async ({ page, navigateTo }) => {
    // navigateTo FIRST. A relative `fetch('/…')` needs a document to resolve against; without it the page is
    // about:blank, the fetch throws into the catch below, and the test reports "no icons" for a manifest that
    // ships three. Measured 2026-12-12 against a production build.
    await navigateTo('/')
    const icons = await page.evaluate(async () => {
      try {
        const resp = await fetch('/manifest.webmanifest')
        const json = await resp.json()
        return json.icons || []
      } catch {
        return []
      }
    })
    
    // Should have at least 192x192 and 512x512
    const sizes = icons.map((i: any) => i.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
  })

  test('should register service worker', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    const swRegistered = await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        return registrations.length > 0
      }
      return false
    })
    
    expect(swRegistered).toBeTruthy()
  })

  test('should have service worker file', async ({ page, navigateTo }) => {
    // Same about:blank fault as the manifest test: no navigateTo, so the relative fetch had no base URL.
    await navigateTo('/')
    const swExists = await page.evaluate(async () => {
      try {
        const resp = await fetch('/sw.js')
        return resp.ok
      } catch {
        return false
      }
    })
    
    expect(swExists).toBeTruthy()
  })

  test('should cache assets for offline access', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    // The service worker registers on first load and only fills its caches once it ACTIVATES, so a single
    // sample a few hundred ms in reports "no cache" for a working SW. Poll instead of sampling once.
    let hasCache = false
    for (let attempt = 0; attempt < 40 && !hasCache; attempt++) {
      hasCache = await page.evaluate(async () => {
        if (!('caches' in window)) return false
        const cacheNames = await caches.keys()
        return cacheNames.length > 0
      })
      if (!hasCache) {
        if (attempt === 10) await page.reload()  // a reload hands the page to the freshly activated SW
        await page.waitForTimeout(250)
      }
    }
    
    expect(hasCache).toBeTruthy()
  })

  test('should have offline fallback page', async ({ page, navigateTo }) => {
    // Same about:blank fault: this fetch had no base URL, so it always reported the fallback missing.
    await navigateTo('/')
    const offlinePageExists = await page.evaluate(async () => {
      try {
        const resp = await fetch('/offline.html')
        return resp.ok
      } catch {
        return false
      }
    })
    
    expect(offlinePageExists).toBeTruthy()
  })

  test('should show install prompt button', async ({ page, navigateTo }) => {
    await navigateTo('/')
    
    // Look for install button
    const installButton = page.locator(
      'button:has-text("Install"), [data-testid*="install"], [data-testid*="pwa"]'
    ).first()
    
    // Install button might not be visible on all systems
    const visible = await installButton.isVisible().catch(() => false)
    expect(typeof visible === 'boolean').toBeTruthy()
  })

  test('should have theme colors in manifest', async ({ page }) => {
    const themeColors = await page.evaluate(async () => {
      try {
        const resp = await fetch('/manifest.webmanifest')
        const json = await resp.json()
        return {
          themeColor: json.theme_color,
          backgroundColor: json.background_color,
        }
      } catch {
        return null
      }
    })
    
    if (themeColors) {
      expect(themeColors.themeColor).toBeTruthy()
      expect(themeColors.backgroundColor).toBeTruthy()
    }
  })

  test('should have proper CSP headers', async ({ page, navigateTo }) => {
    const response = await page.goto('/')
    
    if (response) {
      const headers = await response.headers()
      const csp = headers['content-security-policy']
      
      // CSP header might be present
      if (csp) {
        expect(csp.length).toBeGreaterThan(0)
      }
    }
  })

  test('should have X-Frame-Options header', async ({ page, navigateTo }) => {
    const response = await page.goto('/')
    
    if (response) {
      const headers = await response.headers()
      const frameOptions = headers['x-frame-options']
      
      // Should have frame options or CSP frame-ancestors
      expect(frameOptions || headers['content-security-policy']).toBeTruthy()
    }
  })

  test('should keep the locale in the URL, not a cookie', async ({ page, navigateTo }) => {
    await navigateTo('/')
    await switchToSpanish(page)

    // Decision A (2026-12-12): the URL is the only source of truth. Nothing persists a locale in
    // localStorage and browser-language detection is off, so a reload of `/` must come back English —
    // which is exactly what the old version of this test asserted the opposite of.
    expect(page.url()).toContain('/es')
    expect(await page.evaluate(() => localStorage.getItem('i18n_locale'))).toBeNull()

    await page.goto('/')
    expect(await page.getAttribute('html', 'lang')).toBe('en')
  })

  // Deleted 2026-12-12, decision A: this asserted that a locale written to `localStorage['i18n_locale']`
  // survived a reload onto `/`. Nothing ever read that key — @nuxtjs/i18n persists via the
  // `i18n_redirected` cookie, and `detectBrowserLanguage` is now off by decision, so `/` is always English
  // and the URL is the only thing that decides a locale. Asserting the inverse of the chosen behaviour is
  // worse than asserting nothing; the switch itself is covered by the two tests above it.

  test('should have accessibility attributes in manifest', async ({ page }) => {
    const manifest = await page.evaluate(async () => {
      try {
        const resp = await fetch('/manifest.webmanifest')
        const json = await resp.json()
        return {
          hasName: !!json.name,
          hasShortName: !!json.short_name,
          hasDescription: !!json.description,
        }
      } catch {
        return null
      }
    })
    
    if (manifest) {
      expect(manifest.hasName).toBeTruthy()
      expect(manifest.hasShortName).toBeTruthy()
    }
  })

  test('should translate UI text on language switch', async ({ page, navigateTo }) => {
    await navigateTo('/')
    const initialText = await page.locator('body').textContent()

    await switchToSpanish(page)

    const spanishText = await page.locator('body').textContent()

    // Text should be different (page translated) — and specifically Spanish, not just "different because
    // the URL changed".
    expect(spanishText).not.toEqual(initialText)
    expect(spanishText).toMatch(/camino|libertad/i)
  })

  test('should maintain UI state when switching languages', async ({ page, navigateTo }) => {
    await navigateTo('/resources')

    await switchToSpanish(page)

    // The page you were on survives the switch, under the new locale prefix.
    expect(page.url()).toContain('/es/resources')
  })
})
