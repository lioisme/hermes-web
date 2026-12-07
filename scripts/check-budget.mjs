import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { DIST } from './lib/site.mjs'

const budgets = {
  pageJsGzip: 260_000,
  pageCssGzip: 50_000,
  html: 120_000,
  shots: 3_200_000,
  shotMax: 320_000,
  og: 80_000,
}

const gzipSize = (file) => zlib.gzipSync(fs.readFileSync(file)).length

function firstLoad(page) {
  const file = path.join(DIST, page)
  const html = fs.readFileSync(file, 'utf8')
  const refs = [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1])
  const unique = [...new Set(refs)]
  let js = 0
  let css = 0
  const missing = []
  for (const ref of unique) {
    if (!ref.startsWith('/')) continue
    const asset = path.join(DIST, ref)
    if (!fs.existsSync(asset)) {
      missing.push(ref)
      continue
    }
    if (ref.endsWith('.js')) js += gzipSize(asset)
    else css += gzipSize(asset)
  }
  return { page, js, css, assets: unique.length, missing }
}

const pages = ['index.html', 'guide/quickstart.html', 'reference/drivers.html', 'zh/index.html', 'ja/index.html']
const loads = pages.map(firstLoad)
const maxJs = Math.max(...loads.map((l) => l.js))
const maxCss = Math.max(...loads.map((l) => l.css))

let maxHtml = 0
let maxHtmlFile = ''
const stack = [DIST]
while (stack.length) {
  const dir = stack.pop()
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) stack.push(full)
    else if (entry.name.endsWith('.html')) {
      const size = fs.statSync(full).size
      if (size > maxHtml) {
        maxHtml = size
        maxHtmlFile = full
      }
    }
  }
}

const shotsDir = path.join(DIST, 'shots')
const shotSizes = fs.existsSync(shotsDir)
  ? fs.readdirSync(shotsDir).map((name) => fs.statSync(path.join(shotsDir, name)).size)
  : []
const shotsSize = shotSizes.reduce((sum, size) => sum + size, 0)
const shotMax = shotSizes.length ? Math.max(...shotSizes) : 0
const ogDir = path.join(DIST, 'og')
const ogMax = fs.existsSync(ogDir)
  ? Math.max(...fs.readdirSync(ogDir).map((name) => fs.statSync(path.join(ogDir, name)).size))
  : 0

for (const load of loads) {
  console.log(`  ${load.page}: js=${load.js} css=${load.css} assets=${load.assets}${load.missing.length ? ` missing=${load.missing.length}` : ''}`)
}

const rows = [
  ['Max first-load JS (gzip)', maxJs, budgets.pageJsGzip],
  ['Max first-load CSS (gzip)', maxCss, budgets.pageCssGzip],
  ['Largest HTML', maxHtml, budgets.html],
  ['Screenshots total', shotsSize, budgets.shots],
  ['Largest screenshot', shotMax, budgets.shotMax],
  ['Largest OG image', ogMax, budgets.og],
]

let failed = false
for (const [label, value, budget] of rows) {
  const ok = value <= budget
  if (!ok) failed = true
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${value} / ${budget}`)
}
if (maxHtmlFile) console.log(`  largest HTML: ${path.relative(DIST, maxHtmlFile)}`)
if (failed) process.exit(1)
console.log('PASS budget')
