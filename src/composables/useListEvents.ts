import { computed, ref, unref, watch, type Ref } from 'vue'
import { useDocumentVisibility, useTimeoutFn } from '@vueuse/core'
import { accessToken, authorizedFetch, listEventsApi, type ListEventTopic } from '@/api'

interface ListEventsOptions {
  admin?: boolean
  instanceUid?: Ref<string | null>
}

/** 先订阅后首读；流不可用时列表仍能加载，重新连通后补读当前页。 */
export function useListEvents(topic: ListEventTopic, reload: () => Promise<void>, options: ListEventsOptions = {}) {
  const visibility = useDocumentVisibility()
  const path = computed(() => accessToken.value ? listEventsApi.path(topic, options.admin, unref(options.instanceUid) ?? undefined) : null)
  const enabled = ref(false)
  const fallback = useTimeoutFn(() => { enabled.value = true }, 800, { immediate: false })
  const retryDelay = ref(1000)
  const retry = useTimeoutFn(connect, retryDelay, { immediate: false })
  let controller: AbortController | undefined
  let refreshing = false
  let dirty = false
  const refresh = useTimeoutFn(async () => {
    if (refreshing) return
    dirty = false
    refreshing = true
    try {
      await reload()
    }
    finally {
      refreshing = false
      if (dirty) refresh.start()
    }
  }, 150, { immediate: false })

  function receive(event: string) {
    if (event === 'ready') {
      retryDelay.value = 1000
      fallback.stop()
      if (!enabled.value) {
        enabled.value = true
        return
      }
    }
    else if (event !== 'change') return
    if (!dirty) refresh.start()
    dirty = true
  }

  async function connect() {
    if (!path.value) return
    const stream = new AbortController()
    controller = stream
    const { signal } = stream
    try {
      const response = await authorizedFetch(path.value, { headers: { Accept: 'text/event-stream' }, signal })
      if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) return
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (!signal.aborted) {
        const { done, value } = await reader.read()
        if (done || signal.aborted) break
        buffer += decoder.decode(value, { stream: true })
        const frames = buffer.split(/\r?\n\r?\n/)
        buffer = frames.pop()!
        for (const frame of frames) {
          const event = /^event: *([^\r\n]+)/m.exec(frame)?.[1]
          if (event) receive(event)
        }
      }
    }
    catch {
      // 断网和网关主动结束会话都走同一条退避路径。
    }
    finally {
      if (!signal.aborted) {
        stream.abort()
        retry.start()
        retryDelay.value = Math.min(retryDelay.value * 2, 30_000)
      }
    }
  }

  watch([path, visibility], ([url, state], [previous], onCleanup) => {
    if (!url || state === 'hidden') {
      enabled.value = true
      return
    }
    if (url !== previous) enabled.value = false
    if (!enabled.value) fallback.start()
    retryDelay.value = 1000
    void connect()
    onCleanup(() => {
      controller?.abort()
      retry.stop()
      fallback.stop()
      refresh.stop()
      dirty = false
    })
  }, { immediate: true, flush: 'sync' })
  return enabled
}
