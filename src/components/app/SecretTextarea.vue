<script setup lang="ts">
/**
 * ASTATINE_V1 D4/D5（第八十四次业主令④⑤）：多行密钥输入框。
 *
 * 为什么不是 `Input type=password`：PEM / 私钥是多行文本，单行密码框会在换行处
 * 丢结构，编辑时无法核对。本件用「掩码态单行 password + 明文态多行 textarea」
 * 两形态共存，眼睛按钮唯一；原生 Edge/IE 的 `::-ms-reveal` 由全局 CSS 抑制，
 * 全站密钥字段只允许这一枚眼睛（门禁 `secret_input_single_eye.mjs`）。
 */
import { Eye, EyeOff } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { ref, type HTMLAttributes } from 'vue'
import { t } from '@/locales'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

defineOptions({ inheritAttrs: false })

const model = defineModel<string>({ default: '' })

const props = withDefaults(defineProps<{
  class?: HTMLAttributes['class']
  disabled?: boolean
  rows?: number
  /** 初始态明文（编辑已存密文时可读）；缺省掩码 */
  defaultVisible?: boolean
  inputClass?: string
}>(), {
  rows: 4,
  defaultVisible: false,
})

const visible = ref(props.defaultVisible)

function onInput(v: string | number) {
  model.value = String(v)
}
</script>

<template>
  <div class="relative" :class="props.class">
    <Textarea
      v-if="visible"
      v-bind="$attrs"
      :model-value="model"
      :rows="props.rows"
      :disabled="props.disabled"
      :class="[props.inputClass, 'pe-10']"
      @update:model-value="onInput"
    />
    <Input
      v-else
      v-bind="$attrs"
      :model-value="model"
      type="password"
      autocomplete="off"
      :disabled="props.disabled"
      :class="[props.inputClass, 'pe-10']"
      @update:model-value="onInput"
    />
    <Button
      type="button"
      :disabled="props.disabled"
      variant="ghost"
      size="icon-sm"
      class="absolute end-1 top-1"
      :aria-label="visible ? t('common.hide') : t('common.show')"
      @click="visible = !visible"
    >
      <MorphIcon :icon="visible ? EyeOff : Eye" reducedMotion="user" class="size-4" />
    </Button>
  </div>
</template>
