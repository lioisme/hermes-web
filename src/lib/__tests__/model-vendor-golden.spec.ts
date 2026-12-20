import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { coreDir } from '@/tests/siblings'
import { describe, expect, it } from 'vitest'
import { normalizeModelId } from '@/lib/domain/modelvendor'

/**
 * MENDELEVIUM_V1 D6(MD-34):模型 id 归一化**黄金语料**对账。
 *
 * 夹具单源 = hermes-core 的 `rust/foundation/ai-lexicon/tests/fixtures/model-id-golden.json`
 * ——Rust `shared::modelvendor::normalize_model_id` 的同名测试以 `include_str!` 读它。
 * OGANESSON_V1 T2.1(分仓)之前前端另持一份逐字相同的副本,两份文件只靠人工同步;现在
 * 只读那一份。任一侧算法漂移 ⇒ 本件或 Rust 同名测试即红;禁两侧各写一份用例表
 * (PROMETHIUM_V1 D13 镜像合法化的漂移防线)。
 */
const golden = JSON.parse(readFileSync(
  join(coreDir, 'rust', 'foundation', 'ai-lexicon', 'tests', 'fixtures', 'model-id-golden.json'),
  'utf-8',
)) as { cases: Array<{ in: string, out: string }> }

describe('model id 归一化黄金语料(⇄ Rust shared::modelvendor)', () => {
  it('normalizeModelId 逐例等于夹具期望值', () => {
    expect(golden.cases.length).toBeGreaterThanOrEqual(10)
    for (const c of golden.cases) {
      expect(normalizeModelId(c.in), JSON.stringify(c.in)).toBe(c.out)
    }
  })
})
