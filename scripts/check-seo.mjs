import fs from 'node:fs'
import path from 'node:path'
import { DIST, SITE_URL, listHtml, pagePath, parseMeta, resolveTarget } from './lib/site.mjs'

const errors = []
const warnings = []
const titles = new Map()
const descriptions = new Map()
const canonicals = new Set()

function canonicalFor(file) {
  const p = pagePath(file)
  if (p === '/index.html') return `${SITE_URL}/`
  if (p.endsWith('/index.html')) return `${SITE_URL}${p.slice(0, -'index.html'.length)}`
  return `${SITE_URL}${p}`
}

for (const file of listHtml()) {
  const p = pagePath(file)
  if (p === '/404.html') continue
  const html = fs.readFileSync(file, 'utf8')
  const { metas, links, scripts } = parseMeta(html)
  const titleMatch = /<title>([\s\S]*?)<\/title>/.exec(html)
  const title = titleMatch ? titleMatch[1].trim() : ''
  if (!title) errors.push(`${p}: missing title`)
  else if (title.length > 95) warnings.push(`${p}: long title (${title.length})`)
  if (title) {
    if (titles.has(title)) warnings.push(`${p}: duplicate title with ${titles.get(title)}`)
    else titles.set(title, p)
  }

  const desc = metas.find((m) => m.name === 'description')?.content || ''
  if (!desc) errors.push(`${p}: missing description`)
  else if (desc.length < 20 || desc.length > 300) warnings.push(`${p}: description length ${desc.length}`)
  if (desc) {
    if (descriptions.has(desc)) warnings.push(`${p}: duplicate description with ${descriptions.get(desc)}`)
    else descriptions.set(desc, p)
  }

  const canonical = links.find((l) => l.rel === 'canonical')?.href
  const expected = canonicalFor(file)
  if (canonical !== expected) errors.push(`${p}: canonical ${canonical} != ${expected}`)
  if (canonical && /[^\x00-\x7F]/.test(canonical)) errors.push(`${p}: non-ASCII canonical`)
  if (canonical) {
    if (canonicals.has(canonical)) errors.push(`${p}: duplicate canonical ${canonical}`)
    canonicals.add(canonical)
  }

  const alternates = links.filter((l) => l.rel === 'alternate' && l.hreflang)
  const langs = new Set(alternates.map((l) => l.hreflang))
  for (const lang of ['en', 'zh-CN', 'ja', 'ko', 'pt-PT', 'x-default']) {
    if (!langs.has(lang)) errors.push(`${p}: missing hreflang ${lang}`)
  }
  for (const alt of alternates) {
    if (!alt.href?.startsWith(SITE_URL)) errors.push(`${p}: hreflang ${alt.hreflang} not absolute`)
    const rel = alt.href.replace(SITE_URL, '') || '/'
    const target = path.join(DIST, rel.endsWith('/') ? `${rel}index.html` : rel)
    if (!fs.existsSync(target)) errors.push(`${p}: hreflang ${alt.hreflang} target missing (${rel})`)
  }

  const og = Object.fromEntries(metas.filter((m) => m.property?.startsWith('og:')).map((m) => [m.property, m.content]))
  const tw = Object.fromEntries(metas.filter((m) => m.name?.startsWith('twitter:')).map((m) => [m.name, m.content]))
  if (!og['og:title']) errors.push(`${p}: missing og:title`)
  if (!og['og:description']) errors.push(`${p}: missing og:description`)
  if (og['og:url'] !== canonical) errors.push(`${p}: og:url mismatch`)
  if (!tw['twitter:card']) errors.push(`${p}: missing twitter:card`)
  const ogImage = og['og:image']
  if (!ogImage?.startsWith(SITE_URL)) errors.push(`${p}: og:image not absolute`)
  else if (!fs.existsSync(path.join(DIST, ogImage.replace(SITE_URL, '')))) errors.push(`${p}: og:image missing (${ogImage})`)
  if (!og['og:locale']) errors.push(`${p}: missing og:locale`)

  const h1 = (html.match(/<h1\b/g) || []).length
  if (h1 !== 1) errors.push(`${p}: h1 count ${h1}`)

  const htmlLang = /<html[^>]*\blang="([^"]+)"/.exec(html)?.[1]
  const expectedLang = p.startsWith('/zh/') ? 'zh-CN' : p.startsWith('/ja/') ? 'ja' : p.startsWith('/ko/') ? 'ko' : p.startsWith('/pt/') ? 'pt-PT' : 'en'
  if (htmlLang !== expectedLang) errors.push(`${p}: html lang ${htmlLang} != ${expectedLang}`)

  for (const script of scripts.filter((s) => s.attrs.type === 'application/ld+json')) {
    try {
      JSON.parse(script.body)
    } catch {
      errors.push(`${p}: invalid JSON-LD`)
    }
  }
}

const sitemapPath = path.join(DIST, 'sitemap.xml')
if (!fs.existsSync(sitemapPath)) errors.push('missing sitemap.xml')
else {
  const sitemap = fs.readFileSync(sitemapPath, 'utf8')
  const locs = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]))
  for (const canonical of canonicals) {
    if (!locs.has(canonical)) errors.push(`sitemap missing ${canonical}`)
  }
}

const robotsPath = path.join(DIST, 'robots.txt')
if (!fs.existsSync(robotsPath)) errors.push('missing robots.txt')
else {
  const robots = fs.readFileSync(robotsPath, 'utf8')
  if (!robots.includes(`${SITE_URL}/sitemap.xml`)) errors.push('robots.txt missing sitemap reference')
}

if (warnings.length) {
  console.log(`warnings: ${warnings.length}`)
  for (const warning of warnings.slice(0, 20)) console.log(`  WARN ${warning}`)
}
if (errors.length) {
  console.log(`FAIL seo: ${errors.length}`)
  for (const error of errors.slice(0, 80)) console.log(`  - ${error}`)
  process.exit(1)
}
console.log(`PASS seo: ${canonicals.size} pages, canonical/hreflang/OG/JSON-LD/sitemap/robots`)
