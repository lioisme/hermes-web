/**
 * 网关地址(API base;OGANESSON_V1 T2.2,前后端分仓)。
 *
 * 内嵌部署 = 二进制同源下发本应用,地址为空即同源,请求形态与分仓前逐字相同;静态站独立托管
 * 本应用时网关在另一个源,须指向它。解析优先级:设置页保存的地址 > 构建期
 * `VITE_API_BASE_URL`(vite.config 已在构建期校验)> 同源。
 *
 * 独立于 `api/` 而落在 lib:它是**连接事实**而非一次调用,`api/http.ts`(逐请求解析)、
 * 失联判定(`stores/connection.ts`)与录入表单三处共读;不经 `@/api` 桶还使得整体桩掉
 * `@/api` 的三十六个既有 spec 不会因为缺一枚导出而断链。
 */
import { notePreferenceWriteFailure } from '@/lib/diagnostics'
import { normalizeApiBase } from '@/lib/domain/apiBase'
import { STORAGE_KEYS, localGet, localRemove, localSet } from '@/lib/storage'

const BAKED_API_BASE = normalizeApiBase(import.meta.env.VITE_API_BASE_URL) ?? ''

/** 设置页保存过的地址;`null` = 从未保存。 */
export function savedApiBase(): string | null {
  return normalizeApiBase(localGet(STORAGE_KEYS.apiBase))
}

/** 当前生效的网关地址;空串 = 同源。逐请求调用 ⇒ 地址只有一个事实源。 */
export function apiBase(): string {
  return savedApiBase() ?? BAKED_API_BASE
}

/** 保存网关地址;`null` = 清除保存值,回到构建期值或同源。 */
export function setApiBase(base: string | null): void {
  if (base === null) {
    localRemove(STORAGE_KEYS.apiBase)
    return
  }
  // 写不进不留无痕现场(HS-08 策略 + V120):否则「保存了却刷新即丢」无从排查。
  if (!localSet(STORAGE_KEYS.apiBase, base)) notePreferenceWriteFailure(STORAGE_KEYS.apiBase)
}

/**
 * 探测 `origin` 上是否有可达的网关:`/health` 2xx 且 JSON 体(静态站对该路径回 404 或回落 HTML)。
 * 跨源时浏览器只在网关放行本站来源后才交出响应 ⇒ 与真实 API 请求同条件,所以它同时是
 * 设置页「测试连接」与冷启动失联判定(`stores/connection.ts`)的依据。
 */
export async function probeGateway(origin: string): Promise<boolean> {
  try {
    const res = await fetch(`${origin}/health`, { cache: 'no-store' })
    return res.ok && (res.headers.get('content-type') ?? '').includes('json')
  }
  catch {
    return false
  }
}
