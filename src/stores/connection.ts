import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiBase, probeGateway } from '@/lib/apiBase'

/**
 * 网关连接态(OGANESSON_V1 T2.2,前后端分仓):「连接网关」对话框的唯一开关。
 *
 * 冷启动公开配置拉取失败时判定一次(每页一次,不随焦点重取反复弹):
 * · 已配地址 ⇒ 网关不可达。交给用户重试或改址 —— 否则改错地址后连登录都进不去,
 *   无处可改(登录态探测同样失败即清位);
 * · 未配地址 ⇒ 同源探一次 `/health`。同源不是网关(静态站回 404 或回落 HTML)=
 *   本应用被独立托管却从未配置地址 ⇒ 弹出;同源仍是网关(内嵌部署暂时故障)不归本对话框,
 *   维持既有告警腿。
 */
export const useConnectionStore = defineStore('connection', () => {
  const dialogOpen = ref(false)
  let judged = false

  /** 返回是否已由本对话框接管(接管 = 不再另出告警吐司,避免双提示)。 */
  async function noteBootstrapFailure(): Promise<boolean> {
    if (judged) return dialogOpen.value
    judged = true
    if (apiBase() !== '' || !(await probeGateway(window.location.origin))) dialogOpen.value = true
    return dialogOpen.value
  }

  return { dialogOpen, noteBootstrapFailure }
})
