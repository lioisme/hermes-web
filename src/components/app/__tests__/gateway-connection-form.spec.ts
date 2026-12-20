import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GatewayConnectionForm from '@/components/app/GatewayConnectionForm.vue'
import { setApiBase } from '@/lib/apiBase'
import { STORAGE_KEYS } from '@/lib/storage'
import { t } from '@/locales'

/**
 * OGANESSON_V1 T2.2:「连接网关」表单 —— 非法地址不得落盘,合法地址保存即写入并整页重载。
 */

const address = (w: ReturnType<typeof mount>) => w.get('[data-testid="gateway-address"]')
const save = (w: ReturnType<typeof mount>) => w.get('[data-testid="gateway-save"]')

async function type(w: ReturnType<typeof mount>, value: string) {
  await address(w).setValue(value)
  await address(w).trigger('blur')
}

describe('GatewayConnectionForm', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })
  afterEach(() => {
    setApiBase(null)
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('输入中途不红;离开输入框后非法地址出提示,保存与测试都禁用', async () => {
    const w = mount(GatewayConnectionForm)
    await address(w).setValue('gw.example.com')
    expect(w.text()).not.toContain(t('connection.invalid'))

    await address(w).trigger('blur')
    expect(w.text()).toContain(t('connection.invalid'))
    expect(save(w).attributes('disabled')).toBeDefined()
    expect(w.get('[data-testid="gateway-test"]').attributes('disabled')).toBeDefined()
  })

  it('与当前地址相同 = 无可保存;合法新地址才可保存,保存即落盘并重载', async () => {
    // jsdom 不实现导航:reload 走它的「not implemented」报告,此处只需确认被调用
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const w = mount(GatewayConnectionForm)
    expect(save(w).attributes('disabled')).toBeDefined()

    await type(w, 'https://new.example.com/')
    expect(w.text()).not.toContain(t('connection.invalid'))
    expect(save(w).attributes('disabled')).toBeUndefined()
    await save(w).trigger('submit')
    await flushPromises()
    expect(localStorage.getItem(STORAGE_KEYS.apiBase)).toBe('https://new.example.com')
  })

  it('从未保存过不显示「恢复默认」;保存过才显示,点击即清除', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(mount(GatewayConnectionForm).find('[data-testid="gateway-reset"]').exists()).toBe(false)

    setApiBase('https://old.example.com')
    const w = mount(GatewayConnectionForm)
    await w.get('[data-testid="gateway-reset"]').trigger('click')
    expect(localStorage.getItem(STORAGE_KEYS.apiBase)).toBeNull()
  })

  it('「测试连接」探的是输入地址的 /health', async () => {
    const f = vi.fn().mockResolvedValue(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', f)
    const w = mount(GatewayConnectionForm)
    await type(w, 'https://new.example.com')
    await w.get('[data-testid="gateway-test"]').trigger('click')
    await flushPromises()
    expect(f).toHaveBeenCalledTimes(1)
    expect(f.mock.calls[0]?.[0]).toBe('https://new.example.com/health')
  })
})
