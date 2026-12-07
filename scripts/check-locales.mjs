import fs from 'node:fs'
import path from 'node:path'
import { transform } from 'esbuild'
import { LOCALES, ROOT } from './lib/site.mjs'

const DOCS = path.join(ROOT, 'docs')
const errors = []
const warnings = []

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (full === path.join(DOCS, 'public')) continue
      if (full === path.join(DOCS, 'private')) continue
      walk(full, out)
    } else if (entry.name.endsWith('.md') && entry.name !== '404.md') {
      out.push(full)
    }
  }
  return out
}

const localeDirs = new Set(LOCALES.filter((l) => l.dir).map((l) => path.join(DOCS, l.dir)))
const englishPages = walk(DOCS).filter((f) => ![...localeDirs].some((d) => f.startsWith(d)))
const rels = englishPages.map((f) => path.relative(DOCS, f))

function frontmatter(file) {
  const text = fs.readFileSync(file, 'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  const data = {}
  if (!match) return { data, text }
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^([a-zA-Z_]+):\s*(.*)$/.exec(line)
    if (m) data[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim()
  }
  return { data, text }
}

for (const rel of rels) {
  const en = path.join(DOCS, rel)
  const { data: enData, text: enText } = frontmatter(en)
  if (!enData.title) errors.push(`EN missing title: ${rel}`)
  if (!enData.description) errors.push(`EN missing description: ${rel}`)
  for (const loc of LOCALES.filter((l) => l.dir)) {
    const file = path.join(DOCS, loc.dir, rel)
    if (!fs.existsSync(file)) {
      errors.push(`${loc.key} missing page: ${rel}`)
      continue
    }
    const { data, text } = frontmatter(file)
    if (!data.title) errors.push(`${loc.key} missing title: ${rel}`)
    if (!data.description) errors.push(`${loc.key} missing description: ${rel}`)
    const enSize = Buffer.byteLength(enText)
    const locSize = Buffer.byteLength(text)
    if (locSize < enSize * 0.3) warnings.push(`${loc.key} suspiciously short: ${rel} (${locSize}/${enSize})`)
    if (text === enText) errors.push(`${loc.key} is identical to English: ${rel}`)
    for (const marker of ['TODO', 'Lorem ipsum', '待翻译', 'TRANSLATE_ME']) {
      if (text.includes(marker)) errors.push(`${loc.key} placeholder ${marker}: ${rel}`)
    }
  }
}

const zhFiles = walk(path.join(DOCS, 'zh'))
const forbidden = ['供应商', '凭据', '优惠码', '商品订单', '虚拟模型']
for (const file of zhFiles) {
  const text = fs.readFileSync(file, 'utf8')
  for (const word of forbidden) {
    if (text.includes(word)) errors.push(`zh forbidden term "${word}": ${path.relative(ROOT, file)}`)
  }
}

async function loadTs(file) {
  const source = fs.readFileSync(file, 'utf8')
  const { code } = await transform(source, { loader: 'ts', format: 'esm' })
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  return mod
}

function shape(value, prefix = '') {
  if (Array.isArray(value)) return value.map((v, i) => shape(v, `${prefix}[${i}]`)).join('\n')
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .map((k) => `${prefix}.${k}\n${shape(value[k], `${prefix}.${k}`)}`)
      .join('\n')
  }
  return prefix
}

try {
  const base = await loadTs(path.join(DOCS, '.vitepress', 'i18n', 'home', 'en.ts'))
  const baseShape = shape(base.en)
  for (const loc of [
    ['zh', 'zh.ts', 'zh'],
    ['ja', 'ja.ts', 'ja'],
    ['ko', 'ko.ts', 'ko'],
    ['pt', 'pt.ts', 'pt'],
  ]) {
    const file = path.join(DOCS, '.vitepress', 'i18n', 'home', loc[1])
    if (!fs.existsSync(file)) {
      errors.push(`missing home copy: ${loc[1]}`)
      continue
    }
    const mod = await loadTs(file)
    const copy = mod[loc[2]]
    if (!copy) {
      errors.push(`home copy ${loc[1]} does not export ${loc[2]}`)
      continue
    }
    if (shape(copy) !== baseShape) errors.push(`home copy shape mismatch: ${loc[1]}`)
    const joined = JSON.stringify(copy)
    for (const marker of ['TODO', 'Lorem ipsum']) if (joined.includes(marker)) errors.push(`home copy placeholder: ${loc[1]}`)
    if (loc[0] !== 'zh' && joined === JSON.stringify(base.en)) errors.push(`home copy not translated: ${loc[1]}`)
  }
} catch (error) {
  errors.push(`home copy check failed: ${error.message}`)
}

console.log(`pages: ${rels.length} × ${LOCALES.length} locales`)
if (warnings.length) {
  console.log(`warnings: ${warnings.length}`)
  for (const warning of warnings.slice(0, 20)) console.log(`  WARN ${warning}`)
}
if (errors.length) {
  console.log(`FAIL ${errors.length}`)
  for (const error of errors.slice(0, 80)) console.log(`  - ${error}`)
  process.exit(1)
}
console.log('PASS locales: page set, frontmatter, translations, glossary terms, home copy')
