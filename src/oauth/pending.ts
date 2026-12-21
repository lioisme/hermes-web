/**
 * OAuth 待绑定提供方快照(FORGE_V1 D8 域内单源):start 前落 localStorage,
 * 回调页在 query.provider 缺失时读取(redirect_uri 未配置平台的身份归位链)。
 * key 归 OAuth 域所有,宿主页面零字面量引用。
 */
import { STORAGE_KEYS, localGet, localRemove, localSet } from '@/lib/storage'

const PENDING_PROVIDER_KEY = STORAGE_KEYS.oauthPendingProvider
const PENDING_STATE_KEY = STORAGE_KEYS.oauthPendingState

export function setPendingProvider(provider: string): void {
  localSet(PENDING_PROVIDER_KEY, provider)
}

export function getPendingProvider(): string | null {
  return localGet(PENDING_PROVIDER_KEY)
}

export function clearPendingProvider(): void {
  localRemove(PENDING_PROVIDER_KEY)
}

/**
 * OAuth state 浏览器 nonce(OGANESSON_V1 T2.3):start 响应把 state 交给本页保存,
 * 回调页在 POST 前本地比对 —— 跨源部署下不依赖三方 cookie 的 CSRF 绑定。
 */
export function setPendingState(state: string): void {
  localSet(PENDING_STATE_KEY, state)
}

export function getPendingState(): string | null {
  return localGet(PENDING_STATE_KEY)
}

export function clearPendingState(): void {
  localRemove(PENDING_STATE_KEY)
}
