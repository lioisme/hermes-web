<script setup lang="ts">
/**
 * 密码/密钥输入框(POLISH_V1 D7/R6):带明文查看切换的统一封装。
 * - InputGroup + 眼睛按钮(Eye/EyeOff),aria-label 用 common.show/hide;
 * - 全站唯一实现,替换登录/注册/管理员重置/提供商凭据等各自为政的开关;
 * - v-model 与原生 Input 同构;其余属性透传(autocomplete/placeholder/aria-invalid)。
 */
import { Eye, EyeOff } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { computed, type HTMLAttributes } from 'vue'
import { t } from '@/locales'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | undefined>({ default: undefined })
const visible = defineModel<boolean | undefined>('visible', { default: undefined })

const props = defineProps<{
  class?: HTMLAttributes['class']
  disabled?: boolean
  autofill?: 'auth'
  autocomplete?: string
  showLabel?: string
  toggleTestId?: string
  /** 透传给内部输入框的 class(如 font-mono) */
  inputClass?: string
  /** ZENITH D6:初始态明文展示(缺省 false = 掩码)。**仅用于「编辑已存密文」场景**
   *  (回填原文可读);auth 三页(用户正在设置的密码)禁传 —— 加载必须 `type=password`,
   *  否则浏览器密码管理器不识别(填充/保存契约失效,MOLYBDENUM_V1 D2 / V-MB6)。 */
  defaultVisible?: boolean
}>()

const emit = defineEmits<{
  /** 输入时通知调用方清错(与 Input 的 @input 用法对齐) */
  (e: 'input'): void
}>()

const shown = computed(() => visible.value ?? props.defaultVisible ?? false)

function onInput(v: string | number) {
  model.value = String(v)
  emit('input')
}
</script>

<template>
  <InputGroup :class="props.class">
    <InputGroupInput
      v-bind="$attrs"
      :model-value="model ?? ''"
      :type="shown ? 'text' : 'password'"
      :autofill="props.autofill"
      :autocomplete="props.autocomplete"
      :disabled="props.disabled"
      :class="props.inputClass"
      @update:model-value="onInput"
    />
    <InputGroupAddon align="inline-end">
      <InputGroupButton
        size="icon-xs"
        :data-testid="props.toggleTestId"
        :disabled="props.disabled"
        :aria-label="shown ? t('common.hide') : props.showLabel ?? t('common.show')"
        @click="visible = !shown"
      >
        <!-- DYSPROSIUM_V1 D1(V14):单实例 prop 驱动变形 —— Eye ⇄ EyeOff 同族经
             morphicons spring 衔接;旧 v-if/v-else 双实例 = 换件而非变形(CopyButton 同范式) -->
        <MorphIcon :icon="shown ? EyeOff : Eye" reducedMotion="user" />
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
</template>
