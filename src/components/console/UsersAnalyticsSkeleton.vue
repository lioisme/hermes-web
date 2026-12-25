<script setup lang="ts">
// chunk 期只依赖轻量外壳；数据期面板已挂载可交互的时间筛选。
import { computed } from 'vue'
import ChartCard from '@/components/app/ChartCard.vue'
import FilterBar from '@/components/app/FilterBar.vue'
import RangeToggle from '@/components/app/RangeToggle.vue'
import StatCards from '@/components/app/StatCards.vue'
import { Skeleton } from '@/components/ui/skeleton'
import { RANGE_ORDER } from '@/lib/ranges'
import { t } from '@/locales'

defineProps<{ bodyOnly?: boolean }>()

const items = computed(() => [
  t('usersAnalytics.kpiTotalUsers'), t('usersAnalytics.kpiNewUsers'),
  t('usersAnalytics.kpiActiveUsers'), t('usersAnalytics.kpiEmailBinding'),
  t('usersAnalytics.kpiOauthBinding'),
].map(label => ({ label, value: '' })))
</script>

<template>
  <div class="flex flex-col gap-4" data-testid="users-analytics-loading" aria-busy="true">
    <FilterBar v-if="!bodyOnly" inert aria-hidden="true">
      <RangeToggle model-value="30d" :ranges="RANGE_ORDER.analytics" test-id-prefix="users-analytics-loading-range" />
    </FilterBar>
    <StatCards :items="items" loading />
    <ChartCard
      v-for="title in [t('usersAnalytics.growthTitle'), t('usersAnalytics.activityTitle')]"
      :key="title"
      :title="title"
    >
      <Skeleton class="h-64 w-full" />
    </ChartCard>
    <ChartCard :title="t('usersAnalytics.distributionTitle')" content-class="flex flex-col gap-6">
      <div class="grid gap-6 *:min-h-95 @3xl/main:grid-cols-3">
        <section
          v-for="title in [t('usersAnalytics.emailTitle'), t('usersAnalytics.providerTitle'), t('usersAnalytics.oauthTitle')]"
          :key="title"
          class="flex min-w-0 flex-col gap-3"
        >
          <h3 class="text-sm font-medium">{{ title }}</h3>
          <div class="flex flex-col gap-4">
            <Skeleton class="h-64 w-full" />
            <div class="grid gap-2">
              <Skeleton v-for="i in 3" :key="i" class="h-5 w-36 max-w-full" />
            </div>
          </div>
        </section>
      </div>
    </ChartCard>
  </div>
</template>
