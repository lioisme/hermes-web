import { en } from './en'
import { zh } from './zh'
import { ja } from './ja'
import { ko } from './ko'
import { pt } from './pt'
import type { HomeCopy } from './types'

export const HOME: Record<string, HomeCopy> = {
  en,
  'zh-CN': zh,
  ja,
  ko,
  'pt-PT': pt,
}
