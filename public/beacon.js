/* One pageview, one beacon, no identifiers.
 *
 * A plain deferred script rather than a Nuxt plugin. In this project a client plugin registered correctly
 * (.nuxt/types/plugins.d.ts listed it) and still never executed in the browser, in dev or in production, with no
 * error anywhere. A script tag in the document cannot fail that way, and the beacon is the one thing whose
 * absence is silent.
 *
 * No cookies, no localStorage, no fingerprint, no IP forwarded. Query string stripped (it carries tokens and
 * emails). Do Not Track and Global Privacy Control honoured.
 */
(function () {
  var ENDPOINT = 'https://shiro-portfolio.rasisg.workers.dev/api/analytics/beacon'
  var last = ''

  function optedOut() {
    if (navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes') return true
    if (navigator.globalPrivacyControl) return true
    return false
  }

  function send(path) {
    if (!path || path === last) return
    last = path
    if (optedOut()) return
    var payload = JSON.stringify({ path: path.slice(0, 120) })
    try {
      var blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' })
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, blob)) return
    } catch (e) {}
    try {
      fetch(ENDPOINT, {
        method: 'POST',
        body: payload,
        headers: { 'content-type': 'text/plain;charset=UTF-8' },
        mode: 'no-cors',
        credentials: 'omit',
        keepalive: true
      })['catch'](function () {})
    } catch (e) {}
  }

  function current() {
    return (location.pathname || '/').split('?')[0] || '/'
  }

  send(current())

  // Client-side navigations: patch history once, and cover the back/forward case.
  var push = history.pushState
  history.pushState = function () {
    var r = push.apply(this, arguments)
    setTimeout(function () { send(current()) }, 0)
    return r
  }
  window.addEventListener('popstate', function () { send(current()) })
})()
