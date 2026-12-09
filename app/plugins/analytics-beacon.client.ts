// One beacon per rendered page, sent straight from the plugin.
//
// Deliberately self-contained: this project did not load a version that called an auto-imported composable. The
// plugin was registered (a trivial probe proved the plugins/ folder is scanned), so the indirection through
// `useAnalyticsBeacon()` was the difference between a chunk that loads and one that never does. A few duplicated
// lines beat a beacon that silently does nothing.
//
// No cookies, no localStorage, no fingerprint, no IP forwarded. Query strings stripped (they carry tokens and
// emails). Do Not Track and Global Privacy Control honoured. sendBeacon with fetch(keepalive) as fallback.

const BEACON = 'https://shiro-portfolio.rasisg.workers.dev/api/analytics/beacon'

export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  let lastSent = ''

  function optedOut(): boolean {
    const dnt = navigator.doNotTrack || (window as unknown as { doNotTrack?: string }).doNotTrack
    if (dnt === '1' || dnt === 'yes') return true
    if ((navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl) return true
    return false
  }

  function record(rawPath: string) {
    const path = (rawPath.split('?')[0] || '/').slice(0, 120)
    if (!path || path === lastSent) return
    lastSent = path
    if (optedOut()) return

    const payload = JSON.stringify({ path })
    try {
      const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' })
      if (navigator.sendBeacon && navigator.sendBeacon(BEACON, blob)) return
    } catch {
      // fall through
    }
    try {
      void fetch(BEACON, {
        method: 'POST',
        body: payload,
        headers: { 'content-type': 'text/plain;charset=UTF-8' },
        mode: 'no-cors',
        credentials: 'omit',
        keepalive: true,
      }).catch(() => {})
    } catch {
      // analytics must never break a page
    }
  }

  nuxtApp.hook('app:mounted', () => record(window.location.pathname))
  router.afterEach((to, from) => {
    if (to.path === from.path) return
    record(to.path)
  })
})
