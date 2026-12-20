import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearTokens, http } from '../http'
import { apiBase, probeGateway, savedApiBase, setApiBase } from '@/lib/apiBase'
import { recentFailures } from '@/lib/diagnostics'
import { STORAGE_KEYS } from '@/lib/storage'

/**
 * OGANESSON_V1 T2.2:网关地址解析与探测。
 * 缺省必须与分仓前逐字同形(空 base = 同源相对路径);保存后逐请求生效。
 */

const seen: string[] = []
http.defaults.adapter = async (config) => {
  seen.push(`${config.baseURL ?? ''}${config.url ?? ''}`)
  return { data: {}, status: 200, statusText: '', headers: {}, config }
}

const json = (status: number) => new Response('{}', { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  seen.length = 0
  clearTokens()
})

afterEach(() => {
  setApiBase(null)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('网关地址解析', () => {
  it('缺省 = 同源:请求地址不带 base', async () => {
    expect(apiBase()).toBe('')
    await http.get('/api/v1/public/config')
    expect(seen).toEqual(['/api/v1/public/config'])
  })

  it('保存后逐请求生效', async () => {
    setApiBase('https://gw.example.com')
    expect(apiBase()).toBe('https://gw.example.com')
    expect(savedApiBase()).toBe('https://gw.example.com')
    await http.get('/api/v1/public/config')
    expect(seen).toEqual(['https://gw.example.com/api/v1/public/config'])
  })

  it('存储里的非法值视同未保存;清除后回到同源', () => {
    localStorage.setItem(STORAGE_KEYS.apiBase, 'javascript:alert(1)')
    expect(savedApiBase()).toBeNull()
    expect(apiBase()).toBe('')
    setApiBase('https://gw.example.com')
    setApiBase(null)
    expect(savedApiBase()).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.apiBase)).toBeNull()
  })

  it('写入被拒 ⇒ 不抛、回落同源,并在有界环里留下指名键位的现场', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    expect(() => { setApiBase('https://gw.example.com') }).not.toThrow()
    expect(apiBase()).toBe('')
    const found = recentFailures().find(f => f.kind === 'storage')
    expect(found?.code).toBe(`storage_write:${STORAGE_KEYS.apiBase}`)
  })
})

describe('probeGateway', () => {
  it('2xx + JSON = 网关;404 / HTML / 网络错误 = 不是;探的是 /health', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json(200))
      .mockResolvedValueOnce(json(404))
      .mockResolvedValueOnce(new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)
    expect(await probeGateway('https://gw.example.com')).toBe(true)
    expect(await probeGateway('https://gw.example.com')).toBe(false)
    expect(await probeGateway('https://gw.example.com')).toBe(false)
    expect(await probeGateway('https://gw.example.com')).toBe(false)
    expect(fetchMock.mock.calls.map(c => c[0])).toEqual(Array.from({ length: 4 }, () => 'https://gw.example.com/health'))
  })
})
