/**
 * pw-smoke.mjs — does every engine in the repo-local store actually launch and render?
 *
 * `playwright install` only checks for an INSTALLATION_COMPLETE marker, so a store can look installed and
 * still be broken (a stalled extractor once left a byte-complete chrome.dll and no marker — see pw.mjs).
 * This launches all three engines, renders a trivial page and reads it back, which is the cheapest proof
 * that the store is usable. Runs in about a second; use it after any install or store repair.
 *
 *   node scripts/pw-smoke.mjs      # or: npm run pw:smoke
 */
import { chromium, firefox, webkit } from '@playwright/test'

const engines = { chromium, firefox, webkit }
let failed = 0
for (const [name, engine] of Object.entries(engines)) {
  try {
    const browser = await engine.launch()
    const page = await browser.newPage()
    await page.setContent('<h1 id=t>ok</h1>')
    const text = await page.textContent('#t')
    const version = browser.version()
    await browser.close()
    console.log(`  ${name.padEnd(9)} ${version.padEnd(18)} rendered="${text}"`)
  } catch (error) {
    failed++
    console.log(`  ${name.padEnd(9)} FAILED: ${String(error.message).split('\n')[0]}`)
  }
}
console.log(failed === 0 ? 'all engines launched' : `${failed} engine(s) failed`)
process.exitCode = failed === 0 ? 0 : 1
