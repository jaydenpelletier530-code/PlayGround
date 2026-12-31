#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$SCRIPT_DIR"

timed() { /usr/bin/time -p "$@"; }

if [[ -z "${CAPTURE_URL:-}" || -z "${CAPTURE_DIR:-}" ]]; then
  echo "CAPTURE_URL and CAPTURE_DIR must be set." >&2
  exit 1
fi

case "$CAPTURE_DIR" in
  "$PROJECT_DIR"|"$PROJECT_DIR"/*)
    echo "CAPTURE_DIR must be outside the project source tree." >&2
    exit 1
    ;;
esac

timed mkdir -p "$CAPTURE_DIR"

TEMP_SCRIPT="$(mktemp "${RUNNER_TEMP:-/tmp}/omgithub-capture-XXXXXX.mjs")"
cleanup() { rm -f -- "$TEMP_SCRIPT"; }
trap cleanup EXIT

cat > "$TEMP_SCRIPT" <<'NODE_EOF'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
if (!url || !output) {
  console.error('CAPTURE_URL and CAPTURE_DIR are required.')
  process.exit(1)
}

const runtimeDir = join(process.env.HOME || '/home/runner', '.local/share/omgithub-playwright')
let chromium
try {
  const require = createRequire(join(runtimeDir, 'package.json'))
  ;({ chromium } = require('playwright'))
} catch (error) {
  console.error('Unable to load Playwright runtime:', error.message)
  process.exit(75)
}

let launchOptions = {
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
}
const configPath = join(runtimeDir, process.platform === 'darwin' ? 'metal.json' : 'linux.json')
if (existsSync(configPath)) {
  try {
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    if (config.browser?.launchOptions) launchOptions = { ...config.browser.launchOptions }
  } catch (error) {
    console.error('Ignoring unreadable browser configuration:', error.message)
  }
}
if (process.platform === 'linux' && !process.env.DISPLAY && existsSync(join(runtimeDir, 'display'))) {
  try {
    process.env.DISPLAY = ':' + readFileSync(join(runtimeDir, 'display'), 'utf8').trim()
  } catch {}
}
if (process.platform === 'linux' && launchOptions.headless === false) {
  const displayNumber = String(process.env.DISPLAY || '').replace(/^:/, '').split('.')[0]
  const hasXServer = displayNumber && existsSync(`/tmp/.X11-unix/X${displayNumber}`)
  if (!hasXServer) {
    launchOptions = {
      ...launchOptions,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    }
  }
}

const transient = (error) => Object.assign(error instanceof Error ? error : new Error(String(error)), { exitCode: 75 })
let browser
try {
  browser = await chromium.launch({ ...launchOptions, timeout: 30000 }).catch((error) => { throw transient(error) })
  const views = [
    { name: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
    { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
  ]
  for (const view of views) {
    const context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      isMobile: view.isMobile,
      hasTouch: view.hasTouch,
      deviceScaleFactor: 1,
    }).catch((error) => { throw transient(error) })
    const page = await context.newPage().catch((error) => { throw transient(error) })
    page.setDefaultTimeout(30000)
    const failures = []
    page.on('pageerror', (error) => {
      console.error(`[${view.name}] pageerror: ${error.message}`)
      failures.push(error.message)
    })
    page.on('response', (response) => {
      if (response.status() >= 400) {
        let origin = ''
        try { origin = new URL(response.url()).origin } catch {}
        if (origin === new URL(url).origin) failures.push(`HTTP ${response.status()}: ${response.url()}`)
      }
    })

    const navigationStart = Date.now()
    const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch((error) => { throw transient(error) })
    if (!response) throw transient(new Error('Navigation returned no response.'))
    if (!response.ok()) {
      const status = response.status()
      const error = new Error(`HTTP ${status} loading ${url}`)
      error.exitCode = [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1
      throw error
    }
    console.log(`[timing] ${view.name} navigate: ${Date.now() - navigationStart} ms`)

    await page.locator('body').waitFor({ state: 'visible' }).catch((error) => { throw transient(error) })
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 15000 }).catch(() => {})
    await page.waitForFunction(() => {
      const canvas = document.querySelector('canvas')
      return (canvas && canvas.width > 0 && canvas.height > 0) || (document.body && document.body.innerText.trim().length > 0)
    }, null, { timeout: 15000 }).catch((error) => { throw transient(error) })

    const startStart = Date.now()
    const startResult = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], [role="button"]'))
      const visible = buttons.filter((el) => {
        const cs = getComputedStyle(el)
        const rect = el.getBoundingClientRect()
        return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && rect.width > 0 && rect.height > 0
      })
      const explicit = document.getElementById('start-btn')
      let target = explicit && visible.includes(explicit) ? explicit : null
      if (!target) {
        const matches = visible.filter((el) => /^(?:start|play)(?:\s+(?:game|now))?$/i.test((el.getAttribute('aria-label') || el.value || el.textContent || '').trim()))
        if (matches.length === 1) target = matches[0]
      }
      if (!target) return { clicked: false, reason: 'not-found' }
      target.click()
      return { clicked: true, label: (target.textContent || '').trim() }
    }).catch((error) => { throw transient(error) })
    console.log(`Capture ${view.name}: auto-start ${startResult.clicked ? 'clicked' : startResult.reason}`)
    if (startResult.clicked) {
      await page.waitForFunction(() => window.__LC && window.__LC.S && window.__LC.S.started === true, null, { timeout: 10000 }).catch(() => {})
    }
    console.log(`[timing] ${view.name} start: ${Date.now() - startStart} ms`)
    await page.waitForTimeout(2000)

    const shotStart = Date.now()
    await page.screenshot({ path: join(output, `final-${view.name}.png`), timeout: 30000 }).catch((error) => {
      if (error.name === 'TimeoutError' || !browser.isConnected()) throw transient(error)
      throw error
    })
    console.log(`[timing] ${view.name} screenshot: ${Date.now() - shotStart} ms`)

    if (failures.length) throw new Error(`Rendering failed for ${view.name}: ${failures.join('; ')}`)
    await context.close().catch(() => {})
  }
} catch (error) {
  console.error(error && error.stack ? error.stack : error)
  process.exitCode = error.exitCode || 1
} finally {
  await browser?.close().catch((error) => {
    console.error(error)
    process.exitCode ||= 75
  })
}
NODE_EOF

timed node "$TEMP_SCRIPT"
