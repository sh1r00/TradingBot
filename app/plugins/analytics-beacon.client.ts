// Fires exactly one beacon per rendered page: once on first paint, once per client-side navigation.
//
// Two bugs this file exists to avoid, both found by testing the reference implementation rather than by reading
// it:
//   1. router.currentRoute.value during hydration is still the initial route, so /about-us was recorded as `/`.
//      window.location.pathname is authoritative at that moment.
//   2. Nuxt resolves the first route through afterEach as well, so the initial page counted twice. A last-sent
//      guard makes the pair idempotent.

export default defineNuxtPlugin((nuxtApp) => {
  const { send } = useAnalyticsBeacon()
  const router = useRouter()

  let lastSent = ''

  function record(rawPath: string) {
    const path = rawPath.split('?')[0] || '/'
    if (!path || path === lastSent) return // same page rendered twice is still one pageview
    lastSent = path
    send(path)
  }

  nuxtApp.hook('app:mounted', () => {
    record(window.location.pathname)
  })

  router.afterEach((to, from) => {
    if (to.path === from.path) return // hash-only change, no new page
    record(to.path)
  })
})
