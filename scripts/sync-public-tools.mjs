import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const dstDir = path.join(root, 'docs', 'public', 'tools')
fs.mkdirSync(dstDir, { recursive: true })
for (const name of ['migrate.mjs', 'export-newapi.mjs']) {
  fs.copyFileSync(path.join(root, 'scripts', name), path.join(dstDir, name))
  console.log(`synced docs/public/tools/${name}`)
}
