#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"
: "${RUNTIME_DIR:?RUNTIME_DIR must point to the preview runtime}"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR for screenshots}"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p env CAPTURE_URL="$CAPTURE_URL" CAPTURE_DIR="$CAPTURE_DIR" node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
const captureStart = await import(pathToFileURL(join(process.env.RUNTIME_DIR, 'scripts/capture-start.mjs')))
const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
const origin = new URL(url).origin
const views = [['desktop', 1440, 900], ['mobile', 390, 844]]
let browser
let renderDefects = []
let transientFailure = false

try {
  if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
  console.time('browser launch')
  try { browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }) }
  catch (error) { console.error(error); process.exitCode = 75; transientFailure = true }
  finally { console.timeEnd('browser launch') }

  if (browser) {
    for (const [name, width, height] of views) {
      let page
      console.time(`${name} capture`)
      try {
        page = await browser.newPage({ viewport: { width, height } })
        page.setDefaultTimeout(30000)
        const pageErrors = []
        page.on('pageerror', error => pageErrors.push(error.message))
        const badResponses = []
        page.on('response', response => {
          if (response.status() >= 400 && new URL(response.url()).origin === origin) badResponses.push(`HTTP ${response.status()}: ${response.url()}`)
        })
        let response
        try { response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }) }
        catch (error) {
          console.error(`${name} navigation failed:`, error)
          transientFailure = true
          process.exitCode = 75
          continue
        }
        if (!response?.ok()) {
          const status = response?.status()
          const transientStatus = !response || [408, 429, 500, 502, 503, 504].includes(status)
          console.error(`${name}: HTTP ${status ?? 'navigation failure'} loading ${url}`)
          if (transientStatus) { transientFailure = true; process.exitCode = 75 }
          else renderDefects.push(`${name}: HTTP ${status}`)
          continue
        }
        await page.locator('body').waitFor({ state: 'visible' })
        await page.waitForFunction(() => document.fonts.status === 'loaded')
        const start = await captureStart.startForCapture(page, { enabled: process.env.CAPTURE_AUTO_START !== 'false', selector: process.env.CAPTURE_START_SELECTOR || '#play' })
        console.log(`${name}: start control ${start.clicked ? 'clicked' : start.reason}`)
        try {
          await page.locator(process.env.CAPTURE_READY_SELECTOR || 'canvas').first().waitFor({ state: 'visible', timeout: 12000 })
        } catch {
          renderDefects.push(`${name}: expected rendered canvas was not visible`)
        }
        await page.waitForTimeout(1000)
        await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 })
        if (pageErrors.length) renderDefects.push(`${name}: ${pageErrors.join('; ')}`)
        if (badResponses.length) renderDefects.push(...badResponses.map(error => `${name}: ${error}`))
      } catch (error) {
        console.error(`${name} capture failed:`, error)
        if (error.name === 'TimeoutError' || !browser.isConnected()) {
          transientFailure = true
          process.exitCode = 75
        } else {
          renderDefects.push(`${name}: ${error.message}`)
        }
      } finally {
        await page?.close().catch(error => console.error(`${name} page close failed:`, error))
        console.timeEnd(`${name} capture`)
      }
    }
  }
} finally {
  console.time('browser close')
  await browser?.close().catch(error => {
    console.error('Browser close failed:', error)
    transientFailure = true
    process.exitCode = 75
  })
  console.timeEnd('browser close')
}

if (renderDefects.length) {
  console.error('Rendering defects:', renderDefects.join(' | '))
  if (!transientFailure) process.exitCode = 1
}
NODE
