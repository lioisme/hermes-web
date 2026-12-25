<script setup lang="ts">
import { computed } from 'vue'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import HintIcon from '@/components/app/HintIcon.vue'

export interface StatItem {
  label: string
  value: string
  /** YTTRIUM_V1 D4.2:口径注记 = 标签行内 info 字形 + AppTooltip(V19 单点
   *  纪律)—— 旧形条件 CardFooter 在等高网格只撑高一枚卡,其余卡下缘留白
   *  (F-02 实证病灶);hint 收进浮层后全部卡几何恒等。
   *  业主令⑪:多值给数组 ⇒ 浮层一行一个,禁 `·` 单行拼接。 */
  hint?: string | string[]
}

const props = withDefaults(defineProps<{
  items: StatItem[]
  /** 首载骨架:与真实卡同网格、同卡壳、同标题/值行高。 */
  loading?: boolean
  /** 数据未到时也要保持真实卡数;缺省 = items.length 或 5。 */
  skeletonCount?: number
  /** 宽屏列数;缺省 5。6 卡场景用 3 避免 5+1 落单。 */
  columns?: 3 | 5
}>(), {
  loading: false,
  skeletonCount: undefined,
  columns: 5,
})

const cards = computed(() => props.loading
  ? Array.from({ length: props.skeletonCount ?? (props.items.length || 5) }, (_, i) => props.items[i])
  : props.items)
</script>

<template>
  <!-- RECTIFY_V2 D8:最高断点 5 列;UI_V4 D4:移动端两列起步(≥375px 不再一行一个) -->
  <div
    class="grid grid-cols-2 gap-4 *:data-[slot=card]:shadow-xs @xl/main:grid-cols-2"
    :class="columns === 3 ? '@5xl/main:grid-cols-3' : '@5xl/main:grid-cols-5'"
  >
    <Card
      v-for="(item, i) in cards"
      :key="item?.label ?? i"
      class="@container/card"
      :data-testid="loading ? 'stat-card-skeleton' : undefined"
      :aria-busy="loading"
    >
      <CardHeader>
        <CardDescription class="flex items-center gap-1">
          <template v-if="item?.label">
            {{ item.label }}
            <HintIcon v-if="item.hint" :label="item.hint" test-id="stat-hint" />
          </template>
          <Skeleton v-else-if="loading" class="h-5 w-24 max-w-full" />
        </CardDescription>
        <CardTitle class="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
          <Skeleton v-if="loading" class="h-lh w-20 max-w-full" />
          <template v-else>{{ item?.value }}</template>
        </CardTitle>
      </CardHeader>
    </Card>
  </div>
</template>
