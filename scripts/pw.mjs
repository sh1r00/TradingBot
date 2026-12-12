#!/usr/bin/env node
/**
 * pw.mjs — run the Playwright CLI against THIS repo's browser store.
 *
 * Why this exists: Playwright keeps browsers in one machine-wide cache unless PLAYWRIGHT_BROWSERS_PATH points
 * elsewhere, and `playwright install` garbage-collects builds it thinks are unused. This repo pins Chromium 1169
 * (Playwright 1.52) and also needs Firefox and WebKit; the shared cache held other revisions and no WebKit at all.
 * Installing here therefore
 * deleted another project's browser and still could not run this repo's suite — both failure modes at once.
 *
 * With a repo-local store, `npm run pw:install` only ever touches ./.playwright-browsers, so it cannot break another
 * project, and every project can pin whatever Playwright version it likes.
 *
 * Usage:
 *   node scripts/pw.mjs install              # all browsers this config uses
 *   node scripts/pw.mjs install --dry-run    # show what is missing, download nothing
 *   node scripts/pw.mjs test                 # run the e2e suite
 *   node scripts/pw.mjs test --project=chromium
 *
 * Two traps this wrapper now defends against, both measured on 2026-12-11/12:
 *
 * 1. `install <one-browser>` PRUNES THE OTHERS. `install firefox` printed "Removing unused browser at
 *    …/chromium-1169" and deleted a 237 MB browser the suite still needs. So an argument list that names
 *    browsers is refused: install takes no browser names, which is what installs all of them.
 * 2. A killed install leaves `.playwright-browsers/__dirlock` behind, and Playwright then blocks on it
 *    FOREVER while printing NOTHING. That is indistinguishable from a slow download: a session died after
 *    two runs of 5-9 minutes with no output and no new browser. So a lock's age decides: older than any
 *    install this repo has completed means stale, and it gets cleared before the CLI is started.
 *    (Deliberately not a PID probe — `process.kill(pid, 0)` reports an unreaped Windows PID as alive, and
 *    `tasklist /FI` is mangled into a path by MSYS bash. Both were measured failing here.)
 *
 * 3. THIS HOST'S EXTRACTOR CAN HANG AFTER WRITING THE LARGEST FILE. `install` downloaded the 151 MB
 *    Chromium zip correctly, extracted chrome.dll (248,189,952 bytes — verified byte-complete against the
 *    zip) and then sat at 0% CPU forever, never writing INSTALLATION_COMPLETE, so every retry deleted the
 *    "unused" dir and started over. The fix is not to fight it: Playwright only checks for the marker file,
 *    so extract the same archive with `unzip` and touch the marker —
 *      curl -o /tmp/b.zip https://cdn.playwright.dev/builds/<browser>/<rev>/<file>.zip
 *      unzip -q /tmp/b.zip -d .playwright-browsers/<browser>-<rev>/ && touch .playwright-browsers/<browser>-<rev>/INSTALLATION_COMPLETE
 *    The `dbazure` CDN path Playwright prefers is also dead from this network (0 bytes), while
 *    cdn.playwright.dev/builds serves at ~34 MB/s — so set PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.playwright.dev
 *    for the download half. `npm run pw:smoke` proves the result actually launches.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
if (args.length === 0) {
  console.error('usage: node scripts/pw.mjs <install|test|show-report> [args…]')
  process.exit(2)
}

const [command, ...rest] = args
const store = resolve(process.cwd(), '.playwright-browsers')
const cli = resolve(process.cwd(), 'node_modules/playwright/cli.js')
if (!existsSync(cli)) {
  console.error(`pw: ${cli} not found — run npm install first`)
  process.exit(2)
}

const PRUNABLE = ['chromium', 'chromium-headless-shell', 'firefox', 'webkit', 'ffmpeg', 'winldd', 'all']
const named = rest.filter((a) => !a.startsWith('-') && PRUNABLE.includes(a))
if (command === 'install' && named.length > 0) {
  console.error(
    `pw: refusing to install named browser(s): ${named.join(', ')}\n` +
      '    `playwright install <name>` deletes the browsers you did not name.\n' +
      '    Run `node scripts/pw.mjs install` with no browser names to install every browser the config uses.',
  )
  process.exit(2)
}

/**
 * Is the held lock stale? Decided by the marker's AGE, not by a PID probe.
 *
 * Two measurements on this host (2026-12-12) killed the PID approach: `process.kill(pid, 0)` reported a dead
 * installer as alive (EPERM, not ESRCH, for an unreaped PID), and `tasklist /FI "PID eq N"` is unusable from
 * MSYS bash, which rewrites `/FI` into a path. PIDs are also reused by Windows, so even a successful probe can
 * name a different process. A marker older than any install this repo has ever completed is stale by
 * definition — and unlike a PID check it can never wedge the wrapper forever.
 */
const STALE_AFTER_MS = 10 * 60 * 1000

function lockIsStale() {
  const marker = resolve(store, '.pw-install.pid')
  if (!existsSync(marker)) return true
  const ageMs = Date.now() - statSync(marker).mtimeMs
  return !Number.isFinite(ageMs) || ageMs > STALE_AFTER_MS
}

const lockDir = resolve(store, '__dirlock')
if (existsSync(lockDir)) {
  if (lockIsStale()) {
    console.log('pw: clearing a stale __dirlock (its installer is gone; Playwright would block on it silently)')
    rmSync(lockDir, { recursive: true, force: true })
    rmSync(resolve(store, '.pw-install.pid'), { force: true })
  } else {
    const pid = readFileSync(resolve(store, '.pw-install.pid'), 'utf8').trim()
    console.error(
      `pw: another install is running (pid ${pid}) — not starting a second one.\n` +
        '    If that process is gone, delete .playwright-browsers/__dirlock and retry.',
    )
    process.exit(2)
  }
}

if (command === 'install') {
  writeFileSync(resolve(store, '.pw-install.pid'), String(process.pid))
}

const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: store }
console.log(`pw: ${args.join(' ')}  (browsers: ${store})`)
const result = spawnSync(process.execPath, [cli, ...args], { stdio: 'inherit', env })

if (command === 'install') {
  rmSync(resolve(store, '.pw-install.pid'), { force: true })
}
process.exitCode = result.status ?? 1
