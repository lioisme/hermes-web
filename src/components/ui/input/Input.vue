<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, ref, useAttrs } from 'vue'
import { useVModel } from '@vueuse/core'
import { cn, inputAutofill, NO_AUTOFILL } from '@/lib/utils'

defineOptions({ inheritAttrs: false })

const attrs = useAttrs()
const inputElement = ref<HTMLInputElement | null>(null)
defineExpose({ inputElement })

const props = defineProps<{
  autofill?: 'auth'
  autocomplete?: string
  defaultValue?: string | number
  modelValue?: string | number
  class?: HTMLAttributes['class']
}>()

const emits = defineEmits<{
  (e: 'update:modelValue', payload: string | number): void
}>()

const modelValue = useVModel(props, 'modelValue', emits, {
  passive: true,
  defaultValue: props.defaultValue,
})

const inputClass = computed(() => cn(
  'dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 h-9 rounded-md border bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] file:h-7 file:text-sm file:font-medium focus-visible:ring-3 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]',
  props.class,
))
</script>

<template>
  <!-- 文件槽只由浏览器维护；其他类型保留Vue v-model的IME/number原语。 -->
  <input
    ref="inputElement"
    v-if="attrs.type === 'file'"
    data-slot="input"
    v-bind="{ ...$attrs, ...NO_AUTOFILL }"
    :class="inputClass"
  >
  <input
    ref="inputElement"
    v-else
    v-model="modelValue"
    data-slot="input"
    v-bind="{ ...$attrs, ...inputAutofill(props.autofill, props.autocomplete) }"
    :class="inputClass"
  >
</template>
