import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setApiBase } from '@/lib/apiBase'
import { useConnectionStore } from '@/stores/connection'

/**
 * OGANESSON_V1 T2.2:冷启动失联判定 —— 「连接网关」对话框何时弹出。
 * 内嵌部署(同源仍是网关)暂时故障不得被对话框打扰。
 */

const health = (ok: boolean) => vi.fn().mockResolvedValue(
  new Response('{}', { status: ok ? 200 : 404, headers: { 'content-type': 'application/json' } }),
)

describe('useConnectionStore.noteBootstrapFailure', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })
  afterEach(() => {
    setApiBase(null)
    vi.unstubAllGlobals()
  })

  it('未配地址 + 同源不是网关(独立托管却从未配置)⇒ 弹出', async () => {
    vi.stubGlobal('fetch', health(false))
    const c = useConnectionStore()
    expect(await c.noteBootstrapFailure()).toBe(true)
    expect(c.dialogOpen).toBe(true)
  })

  it('未配地址 + 同源仍是网关(内嵌部署暂时故障)⇒ 不弹,交给既有告警腿', async () => {
    vi.stubGlobal('fetch', health(true))
    const c = useConnectionStore()
    expect(await c.noteBootstrapFailure()).toBe(false)
    expect(c.dialogOpen).toBe(false)
  })

  it('已配地址 + 失联 ⇒ 弹出,且不探测同源', async () => {
    const f = health(true)
    vi.stubGlobal('fetch', f)
    setApiBase('https://gw.example.com')
    const c = useConnectionStore()
    expect(await c.noteBootstrapFailure()).toBe(true)
    expect(f).not.toHaveBeenCalled()
  })

  it('每页只判定一次:之后的失败重取不再探测、不再改判', async () => {
    const f = health(false)
    vi.stubGlobal('fetch', f)
    const c = useConnectionStore()
    await c.noteBootstrapFailure()
    c.dialogOpen = false
    expect(await c.noteBootstrapFailure()).toBe(false)
    expect(f).toHaveBeenCalledTimes(1)
  })
})
