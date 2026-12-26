<script setup lang="ts">
import { computed } from 'vue'
import { Inbox, TriangleAlert } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { routingApi } from '@/api'
import type { LegHealthRowDto } from '@/api'
import { useAsyncData } from '@/composables/useAsyncData'
import { useClientPager } from '@/composables/useClientPager'
import { COL } from '@/lib/columns'
import { LoadingOverlay, PagerBar, StackTable, TablePanelSkeleton } from '@/lib/components'
import { EMPTY_VALUE, formatEpochSeconds } from '@/lib/format'
import { t } from '@/locales'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const healthHandle = useAsyncData((signal) => routingApi.legHealth(signal))
const legs = computed<LegHealthRowDto[]>(() => healthHandle.data.value ?? [])
const { page: legPage, pageSize: legPageSize, paged: legsPaged, total: legsTotal } = useClientPager(() => legs.value)

function legStateBadge(state: LegHealthRowDto['state']): { variant: 'default' | 'secondary' | 'destructive', label: string } {
  if (state === 'open') return { variant: 'destructive', label: t('routing.legOpen') }
  if (state === 'half_open') return { variant: 'secondary', label: t('routing.legHalfOpen') }
  return { variant: 'secondary', label: t('routing.legClosed') }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>
        {{ t('routing.legHealthTitle') }}
      </CardTitle>
    </CardHeader>
    <CardContent class="relative">
      <TablePanelSkeleton
        v-if="healthHandle.phase.value === 'loading'"
        bare
        :gap="0"
        :rows="legPageSize"
        :toolbar="false"
      />
      <Empty
        v-else-if="healthHandle.phase.value === 'error'"
        class="py-8"
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MorphIcon :icon="TriangleAlert" reducedMotion="user" />
          </EmptyMedia>
          <EmptyTitle>{{ t('common.loadingError') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <Empty
        v-else-if="healthHandle.phase.value === 'empty'"
        class="py-8"
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MorphIcon :icon="Inbox" reducedMotion="user" />
          </EmptyMedia>
          <EmptyTitle>{{ t('routing.legsAllHealthy') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <StackTable
        v-else
        :caption="t('routing.legHealthTitle')"
      >
        <TableHeader>
          <TableRow>
            <TableHead :class="COL.num.cls" data-col-display="identity">{{ t('routing.colChannel') }}</TableHead>
            <TableHead :class="COL.num.cls" data-col-display="metric">{{ t('routing.colCredential') }}</TableHead>
            <TableHead :class="COL.badge.cls" data-col-display="metric">{{ t('routing.colLegState') }}</TableHead>
            <TableHead :class="COL.num.cls" data-col-display="metric">{{ t('routing.colStreak') }}</TableHead>
            <TableHead :class="COL.datetime.cls" data-col-display="metric-wide">{{ t('routing.colUntil') }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="(l, i) in legsPaged"
            :key="`${l.channel_id}-${l.endpoint_id}-${l.credential_id}-${i}`"
            data-testid="routing-leg-row"
          >
            <TableCell :class="COL.num.cls">
              {{ l.channel_id }}
            </TableCell>
            <TableCell :class="COL.num.cls">
              {{ l.credential_id ?? EMPTY_VALUE }}
            </TableCell>
            <TableCell :class="COL.badge.cls">
              <Badge :variant="legStateBadge(l.state).variant">{{ legStateBadge(l.state).label }}</Badge>
            </TableCell>
            <TableCell :class="COL.num.cls">
              {{ l.streak }}
            </TableCell>
            <TableCell :class="COL.datetime.cls">
              {{ l.until_epoch > 0 ? formatEpochSeconds(l.until_epoch) : EMPTY_VALUE }}
            </TableCell>
          </TableRow>
        </TableBody>
      </StackTable>
      <PagerBar
        v-if="healthHandle.phase.value === 'ready'"
        v-model:page="legPage"
        v-model:page-size="legPageSize"
        class="mt-4"
        :total="legsTotal"
      />
      <LoadingOverlay :active="healthHandle.loadedOnce.value && healthHandle.loading.value" />
    </CardContent>
  </Card>
</template>
