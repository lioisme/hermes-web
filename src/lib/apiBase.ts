import { normalizeApiBases } from '@/lib/domain/apiBase'

const configured = normalizeApiBases(import.meta.env.VITE_API_BASE_URL)
if (!configured) throw new Error('VITE_API_BASE_URL contains an invalid gateway origin')
const bases: readonly string[] = configured

// 同源内嵌部署无需探测；显式配置的异源即使只有一个也要先验证。
let selected = bases.length === 1 && (!bases[0] || bases[0] === window.location.origin) ? bases[0] : undefined
let selecting: Promise<string | undefined> | undefined

async function probeGateway(origin: string): Promise<boolean> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 5_000)
  try {
    const res = await fetch(`${origin}/ready`, {
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal,
    })
    if (!res.ok || !/^application\/json(?:\s*;|$)/i.test(res.headers.get('content-type') ?? '')) return false
    return (await res.json())?.ready === true
  }
  catch {
    return false
  }
  finally {
    window.clearTimeout(timer)
  }
}

/** 首选和故障转移共享单飞；迟到的旧线路错误不能撤销新选择。全失败不向未验证地址发业务请求。 */
export async function ensureApiBase(failed?: string): Promise<string | undefined> {
  if (selected !== undefined && (selected !== failed || bases.length === 1)) return selected
  if (!selecting) {
    selected = undefined
    selecting = (async () => {
      for (const base of bases) {
        if (base !== failed && await probeGateway(base)) {
          selected = base
          return base
        }
      }
    })().finally(() => { selecting = undefined })
  }
  return selecting
}
