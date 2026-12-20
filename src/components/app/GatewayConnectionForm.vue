<script setup lang="ts">
/**
 * 「连接网关」表单(OGANESSON_V1 T2.2,前后端分仓):网关地址的唯一录入面。
 *
 * 两处宿主共用 —— 冷启动失联对话框(`GatewayConnectionHost`)与设置页卡片。保存后整页重载:
 * 公开配置、会话与品牌缓存全部按新地址重新起步,不留任何旧网关的内存态(令牌属旧网关时
 * 由既有 401 刷新链自然登出)。「测试连接」= 探新地址的 `/health`,与真实请求同条件
 * (跨源时网关未放行本站来源即失败),所以测通等于可用。
 */
import { computed, ref } from 'vue'
import { t } from '@/locales'
import { apiBase, probeGateway, savedApiBase, setApiBase } from '@/lib/apiBase'
import { notifyErrorText, notifySuccess } from '@/lib/notify'
import { normalizeApiBase } from '@/lib/domain/apiBase'
import { LoadingButton } from '@/lib/components'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'

const input = ref(apiBase())
const testing = ref(false)
/** 非法提示在用户离开输入框后才出现(输入中途不红) */
const touched = ref(false)

const normalized = computed(() => normalizeApiBase(input.value))
const invalid = computed(() => input.value.trim() !== '' && normalized.value === null)
const dirty = computed(() => (normalized.value ?? '') !== apiBase())
const canSave = computed(() => !invalid.value && dirty.value)
/** 只有保存过地址的人才需要「恢复默认」 */
const canReset = savedApiBase() !== null

async function test() {
  testing.value = true
  const ok = await probeGateway(normalized.value ?? window.location.origin)
  testing.value = false
  if (ok) notifySuccess('connection.testOk')
  else notifyErrorText(t('connection.testFail'))
}

function save() {
  if (!canSave.value) return
  setApiBase(normalized.value)
  window.location.reload()
}

function reset() {
  setApiBase(null)
  window.location.reload()
}
</script>

<template>
  <form class="flex flex-col gap-4" data-testid="gateway-connection-form" @submit.prevent="save">
    <Field :data-invalid="invalid && touched">
      <FieldLabel for="gateway-address">{{ t('connection.label') }}</FieldLabel>
      <Input
        id="gateway-address"
        v-model="input"
        type="text"
        inputmode="url"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="max-w-md"
        placeholder="https://gateway.example.com"
        :aria-invalid="invalid && touched"
        data-testid="gateway-address"
        @blur="touched = true"
      />
      <FieldError v-if="invalid && touched" :errors="[t('connection.invalid')]" />
    </Field>
    <div class="flex flex-wrap items-center gap-2">
      <LoadingButton
        type="button"
        variant="outline"
        :loading="testing"
        :disabled="invalid"
        data-testid="gateway-test"
        @click="test"
      >
        {{ testing ? t('connection.testing') : t('connection.test') }}
      </LoadingButton>
      <Button
        type="submit"
        :disabled="!canSave"
        data-testid="gateway-save"
      >
        {{ t('common.save') }}
      </Button>
      <Button
        v-if="canReset"
        type="button"
        variant="ghost"
        data-testid="gateway-reset"
        @click="reset"
      >
        {{ t('connection.reset') }}
      </Button>
    </div>
  </form>
</template>
