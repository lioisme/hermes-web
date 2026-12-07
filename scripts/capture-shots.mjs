import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { chromium } from 'playwright-core'

const root = path.resolve(import.meta.dirname, '..')
const rawDir = path.join(root, 'private', 'shots-raw')
const outDir = path.join(root, 'docs', 'public', 'shots')
const evidenceDir = path.join(root, 'private', 'evidence')
const assetsDir = path.resolve(root, '..', '..', 'rust', 'hermes-router', 'docs', 'assets')
const demo = 'https://tokenrs.cc.cd'

const routes = [
  { name: 'landing', url: '/', expect: 'Tokenrs' },
  { name: 'models', url: '/models', expect: '模型目录' },
  { name: 'rankings', url: '/rankings', expect: '市场观测' },
  { name: 'ecosystem', url: '/ecosystem', expect: '生态图鉴' },
]

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const base = path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
  if (!fs.existsSync(base)) return null
  const stack = [base]
  while (stack.length) {
    const dir = stack.pop()
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) stack.push(full)
      else if (['Google Chrome for Testing', 'Chromium', 'chrome'].includes(entry.name)) return full
    }
  }
  return null
}

function fallback(reason, report) {
  const map = { landing: 'landing.png', models: 'models.png', rankings: 'rankings.png', ecosystem: 'ecosystem.png' }
  for (const route of routes) {
    const src = path.join(assetsDir, map[route.name])
    const dst = path.join(outDir, map[route.name])
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dst)
      report.items.push({ name: route.name, source: 'docs/assets fallback', dst, reason })
    }
  }
}

async function main() {
  fs.mkdirSync(rawDir, { recursive: true })
  fs.mkdirSync(outDir, { recursive: true })
  fs.mkdirSync(evidenceDir, { recursive: true })

  const report = { demo, capturedAt: new Date().toISOString(), executable: null, items: [], errors: [] }
  const exe = findChrome()
  if (!exe) {
    report.errors.push('no Chromium executable found')
    fallback('no chromium', report)
    writeReport(report)
    return
  }
  report.executable = exe

  const browser = await chromium.launch({ executablePath: exe, headless: true })
  for (const route of routes) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      colorScheme: 'light',
      reducedMotion: 'reduce',
      locale: 'en-US',
    })
    const page = await ctx.newPage()
    const url = demo + route.url
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
      await page.waitForFunction(() => document.body && document.body.innerText.length > 300, { timeout: 45000 })
      await page.waitForTimeout(1800)
      const title = await page.title()
      const text = await page.evaluate(() => document.body.innerText.slice(0, 200))
      const raw = path.join(rawDir, `prod-${route.name}.png`)
      await page.screenshot({ path: raw, fullPage: false })
      const dst = path.join(outDir, `${route.name}.png`)
      fs.copyFileSync(raw, dst)
      const size = fs.statSync(dst).size
      report.items.push({ name: route.name, url, title, text: text.replace(/\s+/g, ' ').slice(0, 120), dst, size, source: 'live' })
      console.log(`ok ${route.name} title="${title}" bytes=${size}`)
      if (!title.toLowerCase().includes('tokenrs') && !text.includes('Tokenrs')) {
        report.errors.push(`${route.name}: no Tokenrs marker`)
      }
    } catch (error) {
      report.errors.push(`${route.name}: ${error.message}`)
      console.log(`fail ${route.name}: ${error.message}`)
    } finally {
      await ctx.close()
    }
  }
  await browser.close()

  if (report.items.length < routes.length) fallback(report.errors.join('; '), report)
  writeReport(report)
  if (report.errors.length) process.exitCode = 2
}

function writeReport(report) {
  const file = path.join(evidenceDir, `screenshots-${new Date().toISOString().slice(0, 10)}.json`)
  fs.writeFileSync(file, JSON.stringify(report, null, 2))
  console.log(`report: ${file}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
