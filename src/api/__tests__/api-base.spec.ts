import { afterEach, describe, expect, it, vi } from 'vitest'

const first = 'https://one.test'
const second = 'https://two.test'
const path = '/api/v1/public/config'
const events = '/api/v1/events/calls'
const ready = () => Response.json({ ready: true })
const html = () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
const stream = () => new Response('event: ready\n\n', { headers: { 'Content-Type': 'text/event-stream' } })

// 让真实 axios fetch 适配器走到发包边界，区分匿名探测和业务请求。
async function client(origins = `${first},${second}`) {
  vi.resetModules()
  vi.stubEnv('VITE_API_BASE_URL', origins)
  const requests: Request[] = []
  const respond = vi.fn<(request: Request) => Response | Promise<Response>>((request) => {
    if (request.url.endsWith('/ready')) return ready()
    if (request.url.endsWith(events)) return stream()
    return Response.json({ ok: true })
  })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, options?: RequestInit) => {
    const request = new Request(url, options)
    requests.push(request)
    return respond(request)
  }))
  const api = await import('../http')
  api.storeTokens('access', 'refresh', true)
  return { ...api, requests, respond, urls: () => requests.map(r => r.url) }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
  localStorage.clear()
  sessionStorage.clear()
})

describe('网关选址', () => {
  it('同源不探测，旧地址不参与选择，运行期无改址或偏好写入入口', async () => {
    localStorage.setItem('hermes-router:api-base', 'https://obsolete.test')
    const { http, requests } = await client('')
    const apiBase = await import('@/lib/apiBase')
    expect(apiBase).not.toHaveProperty('savedApiBase')
    expect(apiBase).not.toHaveProperty('setApiBase')
    http.defaults.adapter = async config => ({ config, data: {}, headers: {}, status: 200, statusText: '' })
    expect((await http.get(path)).config.baseURL).toBe('')
    expect(requests).toHaveLength(0)
  })

  it('单个异源也要求 ready；拒绝 HTML、伪 JSON、未就绪和离线，全部失败后下次可重试', async () => {
    const { http, respond, urls } = await client(first)
    respond.mockImplementationOnce(html)
      .mockImplementationOnce(() => new Response('{"ready":true}', { headers: { 'content-type': 'text/notjson' } }))
      .mockImplementationOnce(() => Response.json({ ready: false }))
      .mockRejectedValueOnce(new TypeError('offline'))
    for (let i = 0; i < 4; i++) await expect(http.post('/login', {})).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(urls()).toEqual(Array.from({ length: 4 }, () => `${first}/ready`))
    await http.get(path)
    expect(urls().slice(-2)).toEqual([`${first}/ready`, first + path])
  })

  it('首选优先，axios 与 SSE 共享探测；子路径不污染 API，凭证限于可信入口', async () => {
    vi.stubEnv('BASE_URL', '/console/')
    const { http, authorizedFetch, urls, requests } = await client()
    const [, sse] = await Promise.all([
      http.get(path), authorizedFetch(events, { headers: new Headers({ Accept: 'text/event-stream' }), credentials: 'include' }),
    ])
    expect(urls()[0]).toBe(`${first}/ready`)
    expect(urls().slice(1).sort()).toEqual([first + path, first + events].sort())
    expect(requests[0]?.credentials).toBe('omit')
    expect(requests[0]?.headers.has('Authorization')).toBe(false)
    expect(requests[0]?.cache).toBe('no-store')
    for (const r of requests.slice(1)) {
      expect(r.headers.get('Authorization')).toBe('Bearer access')
      expect(r.headers.has('User-Agent')).toBe(false)
      expect(r.credentials).not.toBe('include')
    }
    expect(requests.every(r => r.redirect === 'error')).toBe(true)
    expect(requests.find(r => r.url.endsWith(events))?.headers.get('accept')).toBe('text/event-stream')
    expect(sse.bodyUsed).toBe(false)
    expect(await sse.text()).toContain('event: ready')
  })

  it('拒绝绝对地址、协议相对地址与浏览器会修正的变体', async () => {
    const { http, authorizedFetch, requests } = await client('')
    for (const bad of ['https://elsewhere.test', '//elsewhere.test', '/\\elsewhere.test', '/\n/elsewhere.test']) {
      await expect(http.get(bad)).rejects.toThrow(TypeError)
      await expect(authorizedFetch(bad)).rejects.toThrow(TypeError)
    }
    expect(requests).toHaveLength(0)
  })

  it('首选坏源跳过，故障转移可回到已恢复的首选，4xx 不换线', async () => {
    const { http, respond, urls } = await client()
    respond.mockImplementationOnce(html).mockImplementationOnce(ready)
      .mockImplementationOnce(() => new Response(null, { status: 429 }))
    await expect(http.get(path)).rejects.toMatchObject({ response: { status: 429 } })
    expect(urls()).toEqual([`${first}/ready`, `${second}/ready`, second + path])
    respond.mockImplementationOnce(html)
    expect((await http.get(path)).data).toEqual({ ok: true })
    expect(urls().slice(3)).toEqual([second + path, `${first}/ready`, first + path])
  })

  it('并发断线只探测一次备用源，SSE 建连和普通读取各重试一次', async () => {
    const { http, authorizedFetch, respond, urls } = await client()
    await http.get(path)
    respond.mockImplementation((r) => {
      if (r.url === first + events) throw new TypeError('Failed to fetch')
      if (r.url === first + path) return new Response(null, { status: 503 })
      if (r.url.endsWith('/ready')) return ready()
      return r.url.endsWith(events) ? stream() : Response.json({ ok: true })
    })
    const [sse, res] = await Promise.all([authorizedFetch(events), http.get(path)])
    expect(res.status).toBe(200)
    expect(await sse.text()).toContain('event: ready')
    expect(urls().slice(2).sort()).toEqual([first + path, first + events, `${second}/ready`, second + path, second + events].sort())
  })

  it('取消与 4xx 不换线；SSE 不接受 HTML 兜底', async () => {
    const { http, authorizedFetch, respond, urls } = await client()
    const signal = AbortSignal.abort()
    await expect(authorizedFetch(events, { signal })).rejects.toMatchObject({ name: 'AbortError' })
    await expect(http.get(path, { signal })).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    expect(urls()).toHaveLength(0)
    respond.mockImplementationOnce(ready).mockImplementationOnce(() => new Response(null, { status: 403 }))
    expect((await authorizedFetch(events)).status).toBe(403)
    respond.mockImplementationOnce(html).mockImplementationOnce(ready).mockImplementationOnce(html)
    await expect(authorizedFetch(events)).rejects.toMatchObject({ kind: 'network' })
    expect(urls().filter(u => u.endsWith(events))).toEqual([first + events, first + events, second + events])
  })

  it('写入与推理断线不重放，只影响下一次请求', async () => {
    const { http, authorizedFetch, respond, urls } = await client()
    const chat = '/v1/chat/completions'
    respond.mockImplementationOnce(ready).mockImplementationOnce(() => new Response(null, { status: 502 }))
    await expect(http.post('/write', {})).rejects.toMatchObject({ response: { status: 502 } })
    await http.get(path)
    respond.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(authorizedFetch(chat, { method: 'POST', body: '{}' })).rejects.toThrow(TypeError)
    await http.get(path)
    expect(urls()).toEqual([`${first}/ready`, `${first}/write`, `${second}/ready`, second + path, second + chat, `${first}/ready`, first + path])
  })

  it('刷新返回 HTML 不覆盖令牌，不重放刷新或原请求', async () => {
    const { http, respond, urls, requests, loadRefreshToken } = await client()
    respond.mockImplementationOnce(ready).mockImplementationOnce(() => new Response(null, { status: 401 })).mockImplementationOnce(html)
    await expect(http.get(path)).rejects.toMatchObject({ response: { status: 401 } })
    expect(loadRefreshToken()).toBe('refresh')
    expect(requests[2]?.redirect).toBe('error')
    await http.get(path)
    expect(urls()).toEqual([`${first}/ready`, first + path, `${first}/api/v1/auth/refresh`, `${second}/ready`, second + path])
  })
})
