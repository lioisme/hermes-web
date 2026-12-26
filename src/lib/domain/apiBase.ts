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
  // URL 会修正反斜杠、点段和空查询串；在解析前先拒绝非 origin 写法。
  if (!/^https?:\/\/[^/?#@\\\s,]+\/?$/i.test(text)) return null
  let url: URL
  try {
    url = new URL(text)
  }
  catch {
    return null
  }
  return url.origin
}

/** 解析构建期的有序候选；空值 = 同源单候选，非法值直接返回 null。 */
export function normalizeApiBases(raw: string | null | undefined): string[] | null {
  const text = (raw ?? '').trim()
  if (!text) return ['']
  const result: string[] = []
  for (const item of text.split(',')) {
    const candidate = normalizeApiBase(item)
    if (candidate === null) return null
    if (!result.includes(candidate)) result.push(candidate)
  }
  return result
}
