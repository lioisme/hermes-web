<script setup lang="ts">
import { computed, ref } from 'vue'
import { Inbox, TriangleAlert } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { routingApi } from '@/api'
import { useAsyncData } from '@/composables/useAsyncData'
import { useClientPager } from '@/composables/useClientPager'
import { COL } from '@/lib/columns'
import { LoadingOverlay, PagerBar, StackTable, TablePanelSkeleton, TruncatedText } from '@/lib/components'
import { formatEpochSeconds } from '@/lib/format'
import { notifyFromApiError, notifySuccess } from '@/lib/notify'
import { t } from '@/locales'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

/** 账号窗人工解除(AC-RG4;输入 channel_id + account_key) */
const resetChannelId = ref('')
const resetAccountKey = ref('')
const resetBusy = ref(false)
const validChannelId = computed(() => {
  const cid = Number(resetChannelId.value)
  return Number.isSafeInteger(cid) && cid > 0
})

// ─── HYDRARGYUM_V1 D5(第七十次业主令① / 审计 V-006):账号禁用窗列表 ──────────
// 事实源 = `upstream_account_blocks`(DB,跨重启);`cooling` = 本实例 TTL 窗
// (进程内瞬态,重启即清 —— 两视图分开如实呈现,禁混成一个「窗列表」)。
// BERKELIUM D8(令⑦):arrayKey 声明载荷数组 ⇒ 骨架/错误/空三态互斥(旧形态首载闪空态)。
const blocksHandle = useAsyncData((signal) => routingApi.accountBlocks(signal), { arrayKey: 'blocks' })
const blocks = computed(() => blocksHandle.data.value?.blocks ?? [])
const { page: blockPage, pageSize: blockPageSize, paged: blocksPaged, total: blocksTotal } = useClientPager(() => blocks.value)
const coolingWindows = computed(() => blocksHandle.data.value?.cooling ?? [])

// 两种解除入口共用写锁；解除后同时更新持久禁用和实例冷却两组数据。
async function resolveBlock(channelId: number, accountKey: string, manual = false): Promise<void> {
  if (!Number.isSafeInteger(channelId) || channelId <= 0 || !accountKey || resetBusy.value || blocksHandle.loading.value) return
  resetBusy.value = true
  try {
    const ok = await routingApi.resetAccountWindow(channelId, accountKey)
    notifySuccess(ok ? 'routing.accountWindowReset' : 'routing.accountWindowNone')
    if (manual) resetAccountKey.value = ''
    await blocksHandle.run()
  }
  catch (e) {
    notifyFromApiError(e)
  }
  finally {
    resetBusy.value = false
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>
        {{ t('routing.accountWindowTitle') }}
      </CardTitle>
    </CardHeader>
    <CardContent class="relative">
      <form
        autocomplete="off"
        class="flex flex-wrap items-center gap-2"
        novalidate
        @submit.prevent="resolveBlock(Number(resetChannelId), resetAccountKey.trim(), true)"
      >
        <Input
          v-model="resetChannelId"
          class="w-full sm:w-32"
          :aria-label="t('routing.colChannel')"
          :disabled="resetBusy"
          data-testid="routing-reset-channel"
          :placeholder="t('routing.colChannel')"
          inputmode="numeric"
          autocomplete="off"
        />
        <Input
          v-model="resetAccountKey"
          class="w-full sm:w-56"
          :aria-label="t('routing.colAccountKey')"
          :disabled="resetBusy"
          data-testid="routing-reset-account"
          :placeholder="t('routing.colAccountKey')"
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          data-testid="routing-reset-submit"
          :disabled="resetBusy || blocksHandle.loading.value || !resetAccountKey.trim() || !validChannelId"
        >
          {{ t('routing.accountWindowResetAction') }}
        </Button>
      </form>

      <!-- HYDRARGYUM_V1 D5(令① / V-006):生效行(DB 为准,跨重启) -->
      <div class="mt-5 text-sm font-medium">
        {{ t('routing.accountBlocksTitle') }}
      </div>
      <!-- BERKELIUM D8(令⑦):四相位互斥 —— 骨架(首载) → 错误 → 空 → 表体,
           禁「首载先闪暂无账户封锁」(旧形态 blocks=[] 无守卫)。 -->
      <TablePanelSkeleton
        v-if="blocksHandle.phase.value === 'loading'"
        bare
        :gap="0"
        :rows="blockPageSize"
        :toolbar="false"
      />
      <Empty v-else-if="blocksHandle.phase.value === 'error'">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MorphIcon :icon="TriangleAlert" reducedMotion="user" />
          </EmptyMedia>
          <EmptyTitle>{{ t('common.loadingError') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <Empty v-else-if="blocksHandle.phase.value === 'empty'">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MorphIcon :icon="Inbox" reducedMotion="user" />
          </EmptyMedia>
          <EmptyTitle>{{ t('routing.accountBlocksEmpty') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <StackTable
        v-else
        :caption="t('routing.accountBlocksTitle')"
      >
        <TableHeader>
          <TableRow>
            <TableHead :class="COL.num.cls" data-col-display="identity">{{ t('routing.colChannel') }}</TableHead>
            <TableHead :class="COL.text.cls" data-col-display="mono">{{ t('routing.colAccountKey') }}</TableHead>
            <TableHead :class="COL.badge.cls" data-col-display="metric">{{ t('routing.colBlockReason') }}</TableHead>
            <TableHead :class="COL.datetime.cls" data-col-display="metric-wide">{{ t('routing.colBlockUntil') }}</TableHead>
            <TableHead :class="COL.action.cls" data-col-display="action">{{ t('routing.colAction') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="b in blocksPaged"
            :key="b.id"
            data-testid="routing-account-block-row"
          >
            <TableCell :class="COL.num.cls">
              {{ b.channel_id }}
            </TableCell>
            <TableCell :class="COL.text.cls">
              <TruncatedText :text="b.account_key" />
            </TableCell>
            <TableCell :class="COL.badge.cls">
              <TruncatedText :text="b.reason_code" />
            </TableCell>
            <TableCell :class="COL.datetime.cls">
              {{ b.blocked_until === null
                ? t('routing.accountBlockPermanent')
                : formatEpochSeconds(b.blocked_until) }}
            </TableCell>
            <TableCell :class="COL.action.cls">
              <!-- WO-118 令②(业主改判):行内钮恢复文本风格(outline 解封;
                   MOSCOVIUM D9 图标形退役,改判留痕 = 任务书 D9)。 -->
              <Button
                variant="outline"
                size="sm"
                :disabled="resetBusy || blocksHandle.loading.value"
                @click="() => void resolveBlock(b.channel_id, b.account_key)"
              >
                {{ t('routing.accountBlockResolve') }}
              </Button>
            </TableCell>
          </TableRow>
        </TableBody>
      </StackTable>
      <PagerBar
        v-if="blocksHandle.phase.value === 'ready'"
        v-model:page="blockPage"
        v-model:page-size="blockPageSize"
        class="mt-4"
        :total="blocksTotal"
      />

      <!-- HYDRARGYUM_V1 D5:本实例 TTL 冷却窗 —— 如实标注「重启即清」,
           把原先不可见的运行时状态变成可见事实(INV-2 最低要求) -->
      <div v-if="blocksHandle.data.value" class="mt-4">
        <div class="text-sm font-medium">
          {{ t('routing.accountCoolingTitle') }}
        </div>
        <div
          v-if="coolingWindows.length > 0"
          class="mt-2 flex flex-wrap gap-2"
          data-testid="routing-account-cooling"
        >
          <Badge
            v-for="c in coolingWindows"
            :key="`${c.channel_id}/${c.account_key}`"
            class="max-w-full wrap-anywhere whitespace-normal"
            variant="outline"
          >
            {{ c.channel_id }} · {{ c.account_key }}
          </Badge>
        </div>
      </div>
      <LoadingOverlay :active="resetBusy || (blocksHandle.loadedOnce.value && blocksHandle.loading.value)" />
    </CardContent>
  </Card>
</template>
