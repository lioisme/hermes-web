<script setup lang="ts">
import { ref } from 'vue'
import { Inbox } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { routingApi } from '@/api'
import type { RoutingDecisionDto } from '@/api'
import { useClientPager } from '@/composables/useClientPager'
import { COL } from '@/lib/columns'
import { LatencyCell, PagerBar, StackTable, TablePanelSkeleton, TruncatedText } from '@/lib/components'
import { EMPTY_VALUE } from '@/lib/format'
import { notifyFromApiError } from '@/lib/notify'
import { t } from '@/locales'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

/** 决策链回放(AC-RG6;request_id 精确查询) */
const replayRequestId = ref('')
const replayBusy = ref(false)
const replayRows = ref<RoutingDecisionDto[] | null>(null)
// 回放结果集(精确查询,天然有界)同律接分页器
const { page: replayPage, pageSize: replayPageSize, paged: replayRowsPaged, total: replayTotal } = useClientPager(() => replayRows.value ?? [])
async function runReplay(): Promise<void> {
  const rid = replayRequestId.value.trim()
  if (rid === '' || replayBusy.value) return
  replayBusy.value = true
  replayPage.value = 1
  replayRows.value = null
  try {
    replayRows.value = await routingApi.replay(rid)
  }
  catch (e) {
    notifyFromApiError(e)
  }
  finally {
    replayBusy.value = false
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>
        {{ t('routing.replayTitle') }}
      </CardTitle>
    </CardHeader>
    <CardContent class="relative">
      <form
        autocomplete="off"
        class="flex flex-wrap items-center gap-2"
        novalidate
        @submit.prevent="() => void runReplay()"
      >
        <Input
          v-model="replayRequestId"
          :disabled="replayBusy"
          class="w-full font-mono sm:w-80"
          :aria-label="t('routing.replayTitle')"
          data-testid="routing-replay-input"
          :placeholder="t('routing.replayPlaceholder')"
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          data-testid="routing-replay-submit"
          :disabled="replayBusy || !replayRequestId.trim()"
        >
          {{ t('routing.replayAction') }}
        </Button>
      </form>
      <TablePanelSkeleton v-if="replayBusy" bare :gap="0" :rows="replayPageSize" :toolbar="false" class="mt-4" />
      <div
        v-else-if="replayRows !== null"
        class="mt-4"
      >
        <Empty
          v-if="replayRows.length === 0"
          class="py-6"
          data-testid="routing-replay-empty"
        >
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MorphIcon :icon="Inbox" reducedMotion="user" />
            </EmptyMedia>
            <EmptyTitle>{{ t('routing.replayNoRows') }}</EmptyTitle>
          </EmptyHeader>
        </Empty>
        <StackTable
          v-else
          :caption="t('routing.replayTitle')"
          data-testid="routing-replay-table"
        >
          <TableHeader>
            <TableRow>
              <TableHead :class="COL.num.cls" data-col-display="identity">#</TableHead>
              <TableHead :class="COL.badge.cls" data-col-display="metric" data-col-priority="secondary">{{ t('routing.colLayer') }}</TableHead>
              <TableHead :class="COL.badge.cls" data-col-display="metric" data-col-priority="secondary">{{ t('routing.colAction') }}</TableHead>
              <TableHead :class="COL.badge.cls" data-col-display="metric" data-col-priority="secondary">{{ t('routing.colFailureClass') }}</TableHead>
              <TableHead :class="COL.name.cls" data-col-display="metric-wide" data-col-priority="secondary">{{ t('routing.colDetail') }}</TableHead>
              <TableHead :class="COL.num.cls" data-col-display="metric">{{ t('metrics.latency') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="(d, i) in replayRowsPaged"
              :key="d.id"
              data-testid="routing-replay-row"
            >
              <TableCell :class="COL.num.cls">
                {{ (replayPage - 1) * replayPageSize + i + 1 }}
              </TableCell>
              <TableCell :class="COL.badge.cls">
                <Badge variant="outline">{{ d.layer ?? EMPTY_VALUE }}</Badge>
              </TableCell>
              <TableCell :class="COL.badge.cls">
                <TruncatedText :text="d.action ?? EMPTY_VALUE" />
              </TableCell>
              <TableCell :class="COL.badge.cls">
                <TruncatedText :text="d.failure_class ?? EMPTY_VALUE" />
              </TableCell>
              <TableCell :class="COL.name.cls">
                <TruncatedText :text="d.detail ?? EMPTY_VALUE" />
              </TableCell>
              <TableCell :class="COL.num.cls">
                <LatencyCell :latency="d.elapsed_ms" />
              </TableCell>
            </TableRow>
          </TableBody>
        </StackTable>
        <PagerBar
          v-if="replayRows.length"
          v-model:page="replayPage"
          v-model:page-size="replayPageSize"
          class="mt-4"
          :total="replayTotal"
        />
      </div>
    </CardContent>
  </Card>
</template>
