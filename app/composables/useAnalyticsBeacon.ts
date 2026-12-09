// One pageview, one beacon, no identifiers.
//
// Client half of the portfolio's federated analytics: each sibling posts a count to /api/analytics/beacon so
// one dashboard can answer "how is the estate doing".
//
//   - no cookies, no localStorage, no fingerprint
//   - no IP stored, none forwarded
//   - path only, query string removed (queries carry tokens and emails)
//   - Do Not Track and Global Privacy Control honoured
//   - navigator.sendBeacon, so a beacon never delays a navigation; fetch(keepalive) as fallback
//
// Because nothing is stored on the device and nothing identifies the person, this needs no consent banner of
// its own. If a site later adds marketing cookies, *those* need consent — not this.
//
// The collector URL is a constant with an optional runtimeConfig override, so installing this on a site is two
// files and zero config edits. A site that points somewhere else (a staging collector, say) wins by setting
// `runtimeConfig.public.analyticsBeaconUrl`.

const DEFAULT_BEACON = 'https://shiro-portfolio.rasisg.workers.dev/api/analytics/beacon'

export function useAnalyticsBeacon() {
  const config = useRuntimeConfig()
  const url = String(config.public.analyticsBeaconUrl || DEFAULT_BEACON)

  function optedOut(): boolean {
    if (typeof navigator === 'undefined') return true
    const dnt = navigator.doNotTrack || (window as unknown as { doNotTrack?: string }).doNotTrack
    if (dnt === '1' || dnt === 'yes') return true
    if ((navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl) return true
    return false
  }

  function send(path: string) {
    if (!url || typeof window === 'undefined') return
    if (optedOut()) return

    // Query strings are where tokens, emails and search terms leak. The collector strips them too; this is the
    // second lock on the same door.
    const clean = (path.split('?')[0] || '/').slice(0, 120)
    const payload = JSON.stringify({ path: clean })

    try {
      // text/plain keeps it a "simple" CORS request, so no preflight is attempted — sendBeacon cannot do one.
      const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' })
      if (navigator.sendBeacon && navigator.sendBeacon(url, blob)) return
    } catch {
      // fall through to fetch
    }

    try {
      void fetch(url, {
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

  return { send }
}
