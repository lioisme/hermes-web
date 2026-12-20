import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 家族目录下同级检出的路径单源(OGANESSON_V1 T2.1 前后端分仓)。
 *
 * 契约测试要读配对仓的源码或夹具(Rust 闭集 ⇄ 词典/展示名对账、黄金语料 parity)。
 * 各 spec 曾经各算一遍「上溯几级再到同级仓」,分仓时上溯层数一变就成片断链
 * (本批实测四例),故收敛到这一处。CI 或非标准布局用 `HERMES_CORE_DIR` /
 * `HERMES_ROUTER_DIR` 指定。
 */
const family = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

export const coreDir = process.env.HERMES_CORE_DIR || join(family, 'hermes-core')
export const routerDir = process.env.HERMES_ROUTER_DIR || join(family, 'hermes-router')

/** 厂商归因黄金语料:唯一副本在 hermes-core(Rust 侧 `include_str!` 读同一文件)。 */
export const modelVendorCorpusPath = join(
  coreDir, 'rust', 'foundation', 'ai-lexicon', 'tests', 'fixtures', 'modelvendor_corpus.json',
)
