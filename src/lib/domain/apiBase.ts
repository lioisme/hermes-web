/**
 * 网关地址(`api base`)的纯归一规则(OGANESSON_V1 T2.2,前后端分仓)。
 *
 * 只收 origin(`https://host[:port]`):网关的路由族(`/api/v1`、`/auth`、`/admin`、`/health`…)
 * 恒挂根路径,所以带路径 / 查询 / 片段 / 内嵌凭证的输入一律判非法,而不是猜用户意图。
 * 本模块零依赖(vite.config 在构建期 import 同一函数校验 `VITE_API_BASE_URL`),
 * 规则只此一份。
 */

/** 把输入折成合法网关 origin;空或非法 = `null`。 */
export function normalizeApiBase(raw: string | null | undefined): string | null {
  const text = (raw ?? '').trim()
  if (!text) return null
  let url: URL
  try {
    url = new URL(text)
  }
  catch {
    return null
  }
  const originOnly = url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password
  if (!originOnly || (url.protocol !== 'https:' && url.protocol !== 'http:')) return null
  return url.origin
}
