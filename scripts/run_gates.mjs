#!/usr/bin/env node
/**
 * hermes-web 前端契约门禁一键入口(`npm run check:gates`;CI 与本地同一条命令)。
 *
 * 每条门禁各自独立成脚本(可单跑调试、失败信息指向具体判据);本件只按固定
 * 顺序执行并汇总退出码。`--self-test` 是各门禁的自证臂(判据能被违例触发),
 * 先跑自证再跑真扫描,防"门禁恒绿"。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const GATES = [
  ['ui_discipline.mjs', '--self-test'],
  ['ui_discipline.mjs', '.'],
  ['filter_uniformity.mjs', '--self-test'],
  ['filter_uniformity.mjs', '.'],
  ['skeleton_standard.mjs', '--self-test'],
  ['skeleton_standard.mjs', '.'],
  ['filter_row_budget.mjs', '--self-test'],
  ['filter_row_budget.mjs', '.'],
  ['theme_contract.mjs', '.'],
  ['copy_discipline.mjs', '.'],
  ['banned_words.mjs', '.'],
  ['term_drift.mjs', '.'],
  ['icon_contrast.mjs', '.'],
  ['secret_input_single_eye.mjs', '.'],
  ['section_toolbar.mjs', '.'],
]

let failed = 0
for (const [script, ...args] of GATES) {
  const rel = path.join('scripts', 'validation', script)
  const res = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'validation', script), ...args], {
    cwd: ROOT,
    stdio: 'inherit',
  })
  const ok = res.status === 0
  if (!ok) failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${rel} ${args.join(' ')}`)
}

if (failed > 0) {
  console.error(`frontend gates: ${failed}/${GATES.length} failed`)
  process.exit(1)
}
console.log(`frontend gates: ${GATES.length}/${GATES.length} passed`)
