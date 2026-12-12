#!/usr/bin/env node
/**
 * pw.mjs — run the Playwright CLI against THIS repo's browser store.
 *
 * Why this exists: Playwright keeps browsers in one machine-wide cache unless PLAYWRIGHT_BROWSERS_PATH points
 * elsewhere, and `playwright install` garbage-collects builds it thinks are unused. This repo pins Chromium 1223 and
 * also needs Firefox and WebKit; the shared cache held 1228/1255 and no WebKit at all. Installing here therefore
 * deleted another project's browser and still could not run this repo's suite — both failure modes at once.
 *
 * With a repo-local store, `npm run pw:install` only ever touches ./.playwright-browsers, so it cannot break another
 * project, and every project can pin whatever Playwright version it likes.
 *
 * Usage:
 *   node scripts/pw.mjs install              # all browsers this config uses
 *   node scripts/pw.mjs install chromium     # one browser
 *   node scripts/pw.mjs test                 # run the e2e suite
 *   node scripts/pw.mjs test --project=chromium
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
if (args.length === 0) {
  console.error('usage: node scripts/pw.mjs <install|test|show-report> [args…]')
  process.exit(2)
}

const store = resolve(process.cwd(), '.playwright-browsers')
const cli = resolve(process.cwd(), 'node_modules/playwright/cli.js')
if (!existsSync(cli)) {
  console.error(`pw: ${cli} not found — run npm install first`)
  process.exit(2)
}

const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: store }
console.log(`pw: ${args.join(' ')}  (browsers: ${store})`)
const result = spawnSync(process.execPath, [cli, ...args], { stdio: 'inherit', env })
process.exitCode = result.status ?? 1
