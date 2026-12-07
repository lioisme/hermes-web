import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import { spawn, spawnSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const hr = path.resolve(root, '..', '..', 'rust', 'hermes-router')
const gatewayBin = fs.existsSync(path.join(hr, 'target', 'release', 'hermes-router'))
  ? path.join(hr, 'target', 'release', 'hermes-router')
  : path.join(hr, 'target', 'debug', 'hermes-router')
const mockScript = path.join(hr, 'scripts', 'validation', 'mock_upstream.mjs')
const workDir = path.join(root, 'private', 'verify')
const evidenceDir = path.join(root, 'private', 'evidence')
const dbPath = path.join(workDir, 'hermes.db')
const admin = { username: 'gwadm', password: 'Migrate#2026' }
const user = { username: 'miguser', password: 'Temp#Passw0rd', email: 'miguser@example.com', balanceUsd: 12.34 }

fs.rmSync(workDir, { recursive: true, force: true })
fs.mkdirSync(workDir, { recursive: true })
fs.mkdirSync(evidenceDir, { recursive: true })

if (!fs.existsSync(gatewayBin)) {
  console.error(`missing gateway binary: ${gatewayBin}`)
  process.exit(2)
}
if (!fs.existsSync(mockScript)) {
  console.error(`missing mock upstream: ${mockScript}`)
  process.exit(2)
}

const evidence = {
  startedAt: new Date().toISOString(),
  gateway: gatewayBin,
  upstream: 'mock_upstream.mjs',
  liveUpstreamAttempt: {
    moss: 'GET /v1/models 200; chat models returned 402/403 (no usable quota)',
    agentrouter: 'network unreachable from this host',
  },
  steps: [],
  errors: [],
}

let mock
let gateway

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitFor(url, predicate, timeoutMs = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) })
      const text = await res.text()
      let json
      try {
        json = JSON.parse(text)
      } catch {
        /* ignore */
      }
      if (predicate(res, json, text)) return { res, json, text }
    } catch {
      /* retry */
    }
    await sleep(250)
  }
  throw new Error(`timeout waiting for ${url}`)
}

async function freePort(preferred) {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', () => {
      const fallback = net.createServer()
      fallback.once('error', reject)
      fallback.listen(0, '127.0.0.1', () => {
        const port = fallback.address().port
        fallback.close(() => resolve(port))
      })
    })
    server.listen(preferred, '127.0.0.1', () => {
      const port = server.address().port
      server.close(() => resolve(port))
    })
  })
}

function run(script, args, env) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 180000,
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

async function api(method, route, token, body) {
  const headers = { 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  const res = await fetch(`http://127.0.0.1:${gatewayPort}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    /* ignore */
  }
  return { status: res.status, json, text }
}

const gatewayPort = await freePort(20170)
const mockPort = await freePort(25110)

try {
  mock = spawn(process.execPath, [mockScript, '--port', String(mockPort), '--bind', '127.0.0.1'], {
    stdio: 'ignore',
    cwd: workDir,
  })
  await waitFor(`http://127.0.0.1:${mockPort}/models`, (res) => res.status === 200)
  evidence.steps.push({ step: 'mock upstream ready', port: mockPort })

  gateway = spawn(
    gatewayBin,
    ['--db', dbPath, '--bind', '127.0.0.1', '--port', String(gatewayPort), '--public-base-url', `http://127.0.0.1:${gatewayPort}`],
    { stdio: 'ignore', cwd: workDir, env: { ...process.env, MIMALLOC_PURGE_DELAY: '0' } },
  )
  await waitFor(`http://127.0.0.1:${gatewayPort}/ready`, (res) => res.status === 200, 45000)
  evidence.steps.push({ step: 'gateway ready', port: gatewayPort })

  const register = await api('POST', '/api/v1/auth/register', null, {
    username: admin.username,
    password: admin.password,
    email: 'gwadm@example.com',
  })
  evidence.steps.push({ step: 'register admin', status: register.status })

  const login = await api('POST', '/api/v1/auth/login', null, admin)
  if (login.status !== 200 || !login.json?.access_token) throw new Error(`admin login ${login.status}: ${login.text.slice(0, 200)}`)
  const adminToken = login.json.access_token
  evidence.steps.push({ step: 'admin login', status: login.status })

  const bundle = {
    source: 'newapi',
    users: [
      {
        username: user.username,
        email: user.email,
        password: user.password,
        balanceUsd: user.balanceUsd,
        keyName: 'migrated-key',
      },
    ],
    providers: [
      {
        slug: 'mock-provider',
        displayName: 'mock-provider',
        driver: 'custom',
        protocols: ['openai-completions'],
        baseUrl: `http://127.0.0.1:${mockPort}/v1`,
        credentials: [{ label: 'mock-key', apiKey: 'mock-upstream-key' }],
        models: ['mock-chat'],
      },
    ],
    platformModels: [
      {
        name: 'mig-model',
        input: 0.1,
        output: 0.3,
        cache: 0.05,
        routes: [{ provider: 'mock-provider', vendorModelId: 'mock-chat', priority: 0, weight: 100 }],
      },
    ],
  }
  const bundlePath = path.join(workDir, 'bundle.json')
  fs.writeFileSync(bundlePath, JSON.stringify(bundle, null, 2))
  const statePath = path.join(workDir, 'state.json')
  const keysPath = path.join(workDir, 'keys.json')
  const baseArgs = ['--bundle', bundlePath, '--target', `http://127.0.0.1:${gatewayPort}`, '--admin-user', admin.username, '--state', statePath, '--out', keysPath]
  const env = { HERMES_ADMIN_PASSWORD: admin.password }

  const dry1 = run(path.join(root, 'scripts', 'migrate.mjs'), [...baseArgs, '--dry-run'], env)
  if (dry1.status !== 0) throw new Error(`dry run failed: ${dry1.stderr || dry1.stdout}`)
  const plan = JSON.parse(dry1.stdout)
  evidence.dryRunBefore = plan
  if (plan.providers !== 1 || plan.platformModels !== 1 || plan.routes !== 1 || plan.users !== 1 || plan.walletCredits !== 1) {
    throw new Error(`unexpected dry-run plan: ${dry1.stdout}`)
  }

  const real = run(path.join(root, 'scripts', 'migrate.mjs'), baseArgs, env)
  if (real.status !== 0) throw new Error(`import failed: ${real.stderr || real.stdout}`)
  const imported = JSON.parse(real.stdout)
  evidence.import = imported

  if (!fs.existsSync(keysPath)) throw new Error('key file was not written')
  const keys = JSON.parse(fs.readFileSync(keysPath, 'utf8'))
  const userKey = keys[user.username]
  if (!userKey?.startsWith('sk-')) throw new Error('user key missing')
  evidence.steps.push({ step: 'api key issued', prefix: userKey.slice(0, 7) })

  const chat = await api('POST', '/v1/chat/completions', userKey, {
    model: 'mig-model',
    messages: [{ role: 'user', content: 'Reply with OK' }],
  })
  if (chat.status !== 200) throw new Error(`chat ${chat.status}: ${chat.text.slice(0, 300)}`)
  const content = chat.json?.choices?.[0]?.message?.content || ''
  if (!content.includes('mock')) throw new Error(`unexpected chat content: ${JSON.stringify(chat.json).slice(0, 300)}`)
  evidence.canary = {
    status: chat.status,
    model: chat.json?.model,
    content,
    usage: chat.json?.usage,
  }

  const messages = await api('POST', '/v1/messages', userKey, {
    model: 'mig-model',
    max_tokens: 32,
    messages: [{ role: 'user', content: 'Reply with OK' }],
  })
  evidence.crossProtocol = { status: messages.status, type: messages.json?.type, content: messages.json?.content?.[0]?.text }

  const userLogin = await api('POST', '/api/v1/auth/login', null, { username: user.username, password: user.password })
  if (userLogin.status !== 200) throw new Error(`user login ${userLogin.status}`)
  const userToken = userLogin.json.access_token

  await sleep(1200)
  const logs = await api('GET', '/api/v1/usage/logs?page=1&page_size=10', userToken)
  const logRows = logs.json?.items || logs.json?.logs || logs.json?.data || []
  const wallet = await api('GET', '/api/v1/wallet', userToken)
  const rawBalance = wallet.json?.balance ?? wallet.json?.wallet?.balance ?? wallet.json?.balance_micros
  const balance = Number(rawBalance) > 1000 ? Number(rawBalance) / 1_000_000 : Number(rawBalance)
  evidence.usage = { status: logs.status, rows: logRows.length, total: logs.json?.total }
  evidence.wallet = { status: wallet.status, rawBalance, balance }
  if (logs.status !== 200) throw new Error(`usage ${logs.status}: ${logs.text.slice(0, 200)}`)
  if (logRows.length === 0) throw new Error('no usage row after canary')
  if (!(Number(balance) < user.balanceUsd)) throw new Error(`wallet did not decrease: ${balance}`)

  const dry2 = run(path.join(root, 'scripts', 'migrate.mjs'), [...baseArgs, '--dry-run'], env)
  if (dry2.status !== 0) throw new Error(`second dry run failed: ${dry2.stderr || dry2.stdout}`)
  const rerun = JSON.parse(dry2.stdout)
  evidence.dryRunAfter = rerun
  if (rerun.providers !== 0 || rerun.platformModels !== 0 || rerun.routes !== 0 || rerun.users !== 0 || rerun.walletCredits !== 0 || rerun.keys !== 0) {
    throw new Error(`rerun is not idempotent: ${dry2.stdout}`)
  }
  if (!(rerun.skipped > 0)) throw new Error('rerun did not report skipped rows')

  evidence.result = 'passed'
  console.log(JSON.stringify({ result: 'passed', canary: evidence.canary.status, content: evidence.canary.content, balance: evidence.wallet.balance, usageRows: evidence.usage.rows, rerun }, null, 2))
} catch (error) {
  evidence.result = 'failed'
  evidence.errors.push(error.message)
  console.error(error.message)
  process.exitCode = 1
} finally {
  for (const child of [gateway, mock]) {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM')
      await sleep(400)
      if (child.exitCode === null) child.kill('SIGKILL')
    }
  }
  evidence.finishedAt = new Date().toISOString()
  const file = path.join(evidenceDir, `migration-${new Date().toISOString().slice(0, 10)}.json`)
  fs.writeFileSync(file, JSON.stringify(evidence, null, 2), { mode: 0o600 })
  console.log(`evidence: ${file}`)
}
