<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { OTPInputEmits, OTPInputProps } from 'vue-input-otp'
import { reactiveOmit } from '@vueuse/core'
import { useForwardPropsEmits } from 'reka-ui'
import { OTPInput } from 'vue-input-otp'
import { cn, inputAutofill } from '@/lib/utils'

defineOptions({ inheritAttrs: false })

const props = defineProps<OTPInputProps & { class?: HTMLAttributes['class'], autofill?: 'auth' }>()

const emits = defineEmits<OTPInputEmits>()

const delegatedProps = reactiveOmit(props, 'class', 'autofill', 'autocomplete')

const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <OTPInput
    v-slot="slotProps"
    v-bind="{ ...forwarded, ...$attrs, ...inputAutofill(props.autofill, 'one-time-code') }"
    :container-class="cn('gap-2 flex items-center has-disabled:opacity-[var(--disabled-opacity)]', props.class)"
    data-slot="input-otp"
    :spellcheck="false"
    class="disabled:cursor-not-allowed"
  >
    <slot v-bind="slotProps" />
  </OTPInput>
</template>
