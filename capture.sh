#!/usr/bin/env bash
set -euo pipefail

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the screenshot output directory.}"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { readFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const url = process.env.CAPTURE_URL
const output = resolve(process.env.CAPTURE_DIR)
let parsed
try {
  parsed = new URL(url)
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('URL must use http or https.')
} catch (error) {
  console.error(`Invalid CAPTURE_URL: ${error.message}`)
  process.exitCode = 1
}

if (!process.exitCode) {
  const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
  const require = createRequire(pathToFileURL(join(runtime, 'package.json')))
  let browser
  let stage = 'browser setup'
  try {
    const { chromium } = require('playwright')
    const config = JSON.parse(await readFile(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
    if (process.platform === 'linux') process.env.DISPLAY ||= `:${(await readFile(join(runtime, 'display'), 'utf8')).trim()}`
    await mkdir(output, { recursive: true })
    stage = 'browser launch'
    browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 })

    for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]]) {
      stage = 'browser page creation'
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
      page.setDefaultTimeout(30000)
      const pageErrors = []
      page.on('pageerror', error => pageErrors.push(error.message))
      stage = 'navigation'
      let response
      try {
        response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
      } catch (error) {
        error.exitCode = 75
        throw error
      }
      if (!response) throw Object.assign(new Error(`No response navigating to ${url}`), { exitCode: 75 })
      if (!response.ok()) {
        const status = response.status()
        throw Object.assign(new Error(`Preview returned HTTP ${status}: ${url}`), { exitCode: status === 408 || status === 429 || status >= 500 ? 75 : 1 })
      }
      stage = 'render verification'
      await page.locator('body').waitFor({ state: 'visible' })
      await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 15000 })
      await page.waitForFunction(() => {
        const body = document.body
        if (!body) return false
        const text = (body.innerText || '').trim()
        const graphic = [...body.querySelectorAll('canvas, img, video, svg')].some(el => {
          const box = el.getBoundingClientRect()
          return box.width > 0 && box.height > 0
        })
        return text.length > 0 || graphic
      }, { timeout: 15000 })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await page.waitForTimeout(500)
      stage = 'screenshot'
      await page.screenshot({ path: join(output, `final-${name}.png`), fullPage: false, timeout: 30000 })
      if (pageErrors.length) throw new Error(`JavaScript error while rendering ${name}: ${pageErrors.join('; ')}`)
      await page.close()
      console.log(`Captured ${name} (${width}x${height}) to ${join(output, `final-${name}.png`)}`)
    }
  } catch (error) {
    console.error(error)
    process.exitCode = error.exitCode || (stage.startsWith('browser ') || stage === 'navigation' ? 75 : 1)
  } finally {
    if (browser) {
      try { await browser.close() } catch (error) {
        console.error(`Failed to close capture browser: ${error.message}`)
        process.exitCode ||= 75
      }
    }
  }
}
NODE
