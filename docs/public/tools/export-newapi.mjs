#!/usr/bin/env node
// Export a real NewAPI SQLite database into the normalized migration bundle.
// Source is read-only. The output contains upstream keys and temporary user
// passwords: it is written with mode 0600 and must never be committed.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'

const argv = process.argv.slice(2)
const args = {}
for (let i = 0; i < argv.length; i += 1) {
  const key = argv[i]
  if (!key.startsWith('--')) continue
  const next = argv[i + 1]
  if (next && !next.startsWith('--')) {
    args[key.slice(2)] = next
    i += 1
  } else {
    args[key.slice(2)] = true
  }
}

const db = args.db
const out = args.out
if (!db || !out) {
  console.error('usage: node export-newapi.mjs --db <newapi.db> --out <bundle.json> [--temp-password <pw>] [--include-admins]')
  process.exit(2)
}
if (!fs.existsSync(db)) {
  console.error(`database not found: ${db}`)
  process.exit(2)
}

function query(sql) {
  const text = execFileSync('sqlite3', ['-json', db, sql], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return text.trim() ? JSON.parse(text) : []
}

function parseJson(value, fallback = {}) {
  if (!value) return fallback
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : fallback
  } catch {
    return fallback
  }
}

function normalizeBase(type, baseUrl) {
  let base = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (!base) return ''
  if ([14, 24].includes(Number(type))) return base
  if (!/\/v1$/i.test(base)) base += '/v1'
  return base
}

function driverFor(type) {
  if (Number(type) === 14) return { driver: 'custom', protocols: ['anthropic-messages'] }
  if (Number(type) === 24) return { driver: 'custom', protocols: ['gemini'] }
  return { driver: 'custom', protocols: ['openai-completions'] }
}

const options = Object.fromEntries(query('select key, value from options').map((row) => [row.key, row.value]))
const quotaPerUnit = Number(options.QuotaPerUnit || 500000)
const modelRatio = parseJson(options.ModelRatio)
const completionRatio = parseJson(options.CompletionRatio)
const cacheRatio = parseJson(options.CacheRatio)

const channels = query('select id,type,name,key,base_url,models,model_mapping,priority,weight,status,"group" from channels where status = 1 order by id')
const users = query('select id,username,role,status,quota,used_quota,email,"group" from users where status = 1 order by id')
const tokens = query('select id,user_id,name,remain_quota,unlimited_quota,expired_time,status,model_limits_enabled,model_limits,allow_ips from tokens where status = 1 order by id')
const versionRow = query('select value from options where key = "Version"')[0]

const includeAdmins = Boolean(args['include-admins'])
const fixedPassword = args['temp-password']
const tokensByUser = new Map()
for (const token of tokens) {
  const list = tokensByUser.get(token.user_id) || []
  list.push(token)
  tokensByUser.set(token.user_id, list)
}

const bundle = {
  source: 'newapi',
  sourceVersion: versionRow?.value || 'unknown',
  quotaPerUnit,
  platformInjectUsd: 0,
  users: [],
  providers: [],
  platformModels: [],
  redeemCodes: [],
}

const skipped = []
const modelMap = new Map()
for (const channel of channels) {
  const models = String(channel.models || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!models.length) {
    skipped.push({ channel: channel.id, reason: 'no models' })
    continue
  }
  const mapping = parseJson(channel.model_mapping)
  const { driver, protocols } = driverFor(channel.type)
  const baseUrl = normalizeBase(channel.type, channel.base_url)
  if (!baseUrl) {
    skipped.push({ channel: channel.id, reason: 'no base_url' })
    continue
  }
  const keys = String(channel.key || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  if (!keys.length) {
    skipped.push({ channel: channel.id, reason: 'no key' })
    continue
  }
  const slug = `newapi-ch${channel.id}`
  bundle.providers.push({
    slug,
    displayName: channel.name || slug,
    driver,
    protocols,
    baseUrl,
    credentials: keys.map((key, index) => ({ label: `newapi-key-${index + 1}`, apiKey: key })),
    models: models.map((model) => mapping[model] || model),
  })

  for (const publicModel of models) {
    const upstream = mapping[publicModel] || publicModel
    const key = `${publicModel}:${slug}:${upstream}`
    if (!modelMap.has(publicModel)) {
      const ratio = Number(modelRatio[publicModel] ?? 0)
      const completion = Number(completionRatio[publicModel] ?? 1)
      const cache = Number(cacheRatio[publicModel] ?? 0)
      bundle.platformModels.push({
        name: publicModel,
        input: ratio * 2,
        output: ratio * completion * 2,
        cache: ratio * cache * 2,
        routes: [],
      })
    }
    const platform = bundle.platformModels.find((item) => item.name === publicModel)
    platform.routes.push({
      provider: slug,
      vendorModelId: upstream,
      priority: Number(channel.priority || 0),
      weight: Number(channel.weight || 100),
    })
    modelMap.set(key, true)
  }
}

for (const user of users) {
  if (!includeAdmins && Number(user.role) >= 10) {
    skipped.push({ user: user.username, reason: 'admin/root user skipped' })
    continue
  }
  const balanceUsd = Number(user.quota || 0) / quotaPerUnit
  // The target requires upper/lower/digit; append a digit so generated passwords always pass.
  const password = fixedPassword || `Mig#${crypto.randomBytes(6).toString('base64url')}7`
  const firstToken = (tokensByUser.get(user.id) || [])[0]
  bundle.users.push({
    username: user.username,
    email: user.email || undefined,
    password,
    balanceUsd: Math.round(balanceUsd * 1e6) / 1e6,
    keyName: firstToken?.name || 'migrated-key',
  })
  skipped.push({
    user: user.username,
    tokens: (tokensByUser.get(user.id) || []).length,
    tokenRemainUsd: (tokensByUser.get(user.id) || []).map((t) => Number(t.remain_quota || 0) / quotaPerUnit),
    reason: 'API keys are reissued, never imported',
  })
}

const redemptions = query("select name, quota, status from redemptions where status = 1 and quota > 0").slice(0, 100)
for (const code of redemptions) {
  bundle.redeemCodes.push({ valueUsd: Number(code.quota) / quotaPerUnit, count: 1, maxUses: 1 })
}

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
fs.writeFileSync(out, JSON.stringify(bundle, null, 2), { mode: 0o600 })
const report = {
  source: 'newapi',
  sourceVersion: bundle.sourceVersion,
  db,
  quotaPerUnit,
  counts: {
    channels: channels.length,
    users: users.length,
    tokens: tokens.length,
    providers: bundle.providers.length,
    platformModels: bundle.platformModels.length,
    routes: bundle.platformModels.reduce((sum, model) => sum + model.routes.length, 0),
    migratedUsers: bundle.users.length,
    redeemCodes: bundle.redeemCodes.length,
  },
  skipped,
  out,
}
console.log(JSON.stringify(report, null, 2))
