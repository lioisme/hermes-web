import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import os from 'node:os'

export const ROOT = path.resolve(import.meta.dirname, '..', '..')
export const DIST = path.join(ROOT, 'docs', '.vitepress', 'dist')
export const SITE_URL = 'https://hermesrouter.org'
export const LOCALES = [
  { key: 'en', dir: '', lang: 'en', prefix: '' },
  { key: 'zh', dir: 'zh', lang: 'zh-CN', prefix: '/zh' },
  { key: 'ja', dir: 'ja', lang: 'ja', prefix: '/ja' },
  { key: 'ko', dir: 'ko', lang: 'ko', prefix: '/ko' },
  { key: 'pt', dir: 'pt', lang: 'pt-PT', prefix: '/pt' },
]

export function listHtml(dir = DIST) {
  const out = []
  const stack = [dir]
  while (stack.length) {
    const current = stack.pop()
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) stack.push(full)
      else if (entry.name.endsWith('.html')) out.push(full)
    }
  }
  return out.sort()
}

export function pagePath(file) {
  return '/' + path.relative(DIST, file).split(path.sep).join('/')
}

export function findChrome() {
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

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.woff2': 'font/woff2',
}

export async function serveDist(port = 0) {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1')
      let rel = decodeURIComponent(url.pathname)
      if (rel.endsWith('/')) rel += 'index.html'
      let file = path.join(DIST, rel)
      if (!file.startsWith(DIST)) {
        res.writeHead(403)
        res.end()
        return
      }
      if (!fs.existsSync(file)) {
        if (fs.existsSync(`${file}.html`)) file = `${file}.html`
        else if (fs.existsSync(path.join(file, 'index.html'))) file = path.join(file, 'index.html')
        else {
          res.writeHead(404, { 'content-type': 'text/plain' })
          res.end('not found')
          return
        }
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' })
      fs.createReadStream(file).pipe(res)
    } catch {
      res.writeHead(500)
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const actual = server.address().port
  return {
    url: `http://127.0.0.1:${actual}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

export function attrs(tag) {
  const out = {}
  for (const match of tag.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)) out[match[1]] = match[2]
  return out
}

export function parseMeta(html) {
  const metas = [...html.matchAll(/<meta\s+([^>]+?)\/?>/g)].map((m) => attrs(m[1]))
  const links = [...html.matchAll(/<link\s+([^>]+?)\/?>/g)].map((m) => attrs(m[1]))
  const scripts = [...html.matchAll(/<script\s+([^>]+?)>([\s\S]*?)<\/script>/g)].map((m) => ({
    attrs: attrs(m[1]),
    body: m[2],
  }))
  return { metas, links, scripts }
}

export function internalTargets(html) {
  const refs = []
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) refs.push(match[1])
  return refs
}

export function resolveTarget(fromFile, ref) {
  const [rawPath] = ref.split('#')
  const [pathname] = rawPath.split('?')
  if (!pathname) return null
  if (/^(?:https?:)?\/\//.test(pathname) || pathname.startsWith('mailto:') || pathname.startsWith('data:')) return null
  const base = pathname.startsWith('/')
    ? path.join(DIST, decodeURIComponent(pathname))
    : path.resolve(path.dirname(fromFile), decodeURIComponent(pathname))
  if (!base.startsWith(DIST)) return null
  const candidates = [base, `${base}.html`, path.join(base, 'index.html')]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return { missing: base }
}
