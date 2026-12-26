import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { accessToken, authorizedFetch } from '@/api'
import { useListEvents } from '../useListEvents'
import { useAsyncData } from '../useAsyncData'
import { queryClient } from '@/lib/query'

vi.mock('@/api', async (original) => ({
  ...await original<typeof import('@/api')>(),
  authorizedFetch: vi.fn(),
}))

const fetchStream = vi.mocked(authorizedFetch)
const streams: ReadableStreamDefaultController<Uint8Array>[] = []
const encoder = new TextEncoder()
const send = (chunk: string) => streams.at(-1)!.enqueue(encoder.encode(chunk))
const ready = 'event: ready\ndata: {}\n\n'
const change = 'event: change\r\ndata: {}\r\n\r\n'
const current = () => fetchStream.mock.lastCall![1]!.signal!
let visibility: DocumentVisibilityState
function show(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  accessToken.value = 'test-session'
  fetchStream.mockReset().mockImplementation(async () => new Response(new ReadableStream({
    start(controller) { streams.push(controller) },
  }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } }))
})

afterEach(() => {
  accessToken.value = null
  streams.length = 0
  queryClient.clear()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('列表变更订阅', () => {
  it('订阅后只首读一次；跨块事件合并，心跳和未知事件不重取', async () => {
    const read = vi.fn(async () => ({ items: [] }))
    const host = mount({
      setup() {
        const immediate = useListEvents('calls', () => list.run())
        const list = useAsyncData(read, { immediate, arrayKey: 'items' })
        return () => null
      },
    })
    expect(fetchStream).toHaveBeenCalledWith('/api/v1/events/calls', expect.objectContaining({ headers: { Accept: 'text/event-stream' } }))
    await flushPromises()
    expect(read).not.toHaveBeenCalled()
    send(ready + ': heartbeat\n\nevent: other\n\n')
    await vi.advanceTimersByTimeAsync(1000)
    expect(read).toHaveBeenCalledTimes(1)
    send(change.slice(0, 8))
    send(change.slice(8) + change.repeat(12))
    await vi.advanceTimersByTimeAsync(200)
    expect(read).toHaveBeenCalledTimes(2)
    const signal = current()
    host.unmount()
    expect(signal.aborted).toBe(true)
  })

  it('断线期间允许首读；退避时隐藏再恢复能重连，正常 EOF 不会空转', async () => {
    fetchStream.mockRejectedValueOnce(new TypeError('offline'))
    const reload = vi.fn(async () => {})
    const host = mount({
      setup() {
        const enabled = useListEvents('wallet', reload, { admin: true })
        return () => String(enabled.value)
      },
    })
    await vi.advanceTimersByTimeAsync(850)
    expect(host.text()).toBe('true')
    show('hidden')
    await vi.advanceTimersByTimeAsync(5000)
    expect(fetchStream).toHaveBeenCalledTimes(1)
    show('visible')
    expect(fetchStream.mock.lastCall![0]).toBe('/api/v1/admin/events/wallet')
    send(ready)
    await vi.advanceTimersByTimeAsync(200)
    expect(reload).toHaveBeenCalledTimes(1)
    streams.at(-1)!.close()
    await vi.advanceTimersByTimeAsync(900)
    expect(fetchStream).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchStream).toHaveBeenCalledTimes(3)
    host.unmount()
  })

  it('切换实例、注销和卸载中止旧流，迟到的信号不能刷新新列表', async () => {
    const instanceUid = ref<string | null>(null)
    const reload = vi.fn(async () => {})
    const host = mount({
      setup() {
        useListEvents('credentials', reload, { admin: true, instanceUid })
        return () => null
      },
    })
    await flushPromises()
    const old = current()
    send(ready + change)
    instanceUid.value = 'pi_a/b'
    expect(old.aborted).toBe(true)
    expect(fetchStream.mock.lastCall![0]).toBe('/api/v1/admin/events/credentials?instance_uid=pi_a%2Fb')
    send(ready)
    await vi.advanceTimersByTimeAsync(300)
    expect(reload).not.toHaveBeenCalled()
    send(change)
    await flushPromises()
    accessToken.value = null
    expect(current().aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(4000)
    expect(reload).not.toHaveBeenCalled()
    expect(fetchStream).toHaveBeenCalledTimes(2)
    host.unmount()
  })
})
