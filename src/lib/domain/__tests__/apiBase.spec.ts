import { describe, expect, it } from 'vitest'
import { normalizeApiBase } from '@/lib/domain/apiBase'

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

  it('非 http(s) 与不成 URL 的输入 = null', () => {
    for (const bad of ['gw.example.com', 'ftp://gw.example.com', 'javascript:alert(1)', 'file:///tmp', '//gw.example.com']) {
      expect(normalizeApiBase(bad)).toBeNull()
    }
  })
})
