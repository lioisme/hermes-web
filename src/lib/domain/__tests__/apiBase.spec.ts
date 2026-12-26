import { describe, expect, it } from 'vitest'
import { normalizeApiBase, normalizeApiBases } from '@/lib/domain/apiBase'

/** OGANESSON_V1 T2.2:网关地址只收 http(s) origin —— 带路径/查询/片段/凭证或非 http(s) 一律拒。 */
describe('normalizeApiBase', () => {
  it('折成 origin:尾斜杠与首尾空白被吃掉', () => {
    expect(normalizeApiBase(' https://gw.example.com/ ')).toBe('https://gw.example.com')
    expect(normalizeApiBase('http://127.0.0.1:2017')).toBe('http://127.0.0.1:2017')
  })

  it('空与缺省 = null(同源部署)', () => {
    expect(normalizeApiBase('')).toBeNull()
    expect(normalizeApiBase('   ')).toBeNull()
    expect(normalizeApiBase(null)).toBeNull()
    expect(normalizeApiBase(undefined)).toBeNull()
  })

  it('带路径 / 查询 / 片段 / 内嵌凭证 = null', () => {
    expect(normalizeApiBase('https://gw.example.com/api')).toBeNull()
    expect(normalizeApiBase('https://gw.example.com/?x=1')).toBeNull()
    expect(normalizeApiBase('https://gw.example.com/#a')).toBeNull()
    expect(normalizeApiBase('https://user:pw@gw.example.com')).toBeNull()
  })

  it('同源为默认；多个 origin 按首次出现顺序归一，任一项错误就拒绝整组', () => {
    expect(normalizeApiBases(undefined)).toEqual([''])
    expect(normalizeApiBases(' https://GW:443/, http://[::1]:2017,https://gw ')).toEqual(['https://gw', 'http://[::1]:2017'])
    for (const bad of ['', 'https:gw', 'https:///gw', 'https://gw/a/..', 'https://gw/?', 'https://gw#', 'https://@gw', 'https://g\nw', 'https://gw\\']) {
      expect(normalizeApiBases(`https://ok,${bad}`)).toBeNull()
    }
  })

  it('非 http(s) 与不成 URL 的输入 = null', () => {
    for (const bad of ['gw.example.com', 'ftp://gw.example.com', 'javascript:alert(1)', 'file:///tmp', '//gw.example.com']) {
      expect(normalizeApiBase(bad)).toBeNull()
    }
  })
})
