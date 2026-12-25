<script setup lang="ts">
import { PAGE_SIZE_DEFAULT } from '@/lib/list'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import FilterBar from './FilterBar.vue'
import MobileCardList from './MobileCardList.vue'

withDefaults(defineProps<{
  rows?: number
  header?: boolean
  toolbar?: boolean
  pager?: boolean
  pagerClass?: string
  bare?: boolean
  gap?: 0 | 3 | 4
  rowHeight?: 'compact' | 'two-line' | 'stacked'
  /** 自带移动模板的表使用 MobileCardList，其余表沿用 StackTable 分卡布局。 */
  mobileFields?: number
  mobileActions?: boolean
  columns?: number
}>(), {
  rows: PAGE_SIZE_DEFAULT,
  header: false,
  toolbar: true,
  pager: true,
  bare: false,
  gap: 3,
  rowHeight: 'compact',
  mobileFields: 0,
  mobileActions: true,
  columns: 5,
})
</script>

<template>
  <component
    :is="bare ? 'div' : Card"
    data-testid="table-panel-skeleton"
    aria-busy="true"
    :class="bare && ['flex flex-col', gap === 4 ? 'gap-4' : gap === 3 ? 'gap-3' : 'gap-0']"
  >
    <CardHeader v-if="header && !bare">
      <Skeleton class="h-6 w-48 max-w-full" />
    </CardHeader>
    <component
      :is="bare ? 'div' : CardContent"
      :class="bare ? 'contents' : ['flex flex-col', gap === 4 ? 'gap-4' : gap === 3 ? 'gap-3' : 'gap-0']"
    >
      <FilterBar v-if="toolbar">
        <Skeleton class="h-9 w-full sm:w-56" />
        <template #actions>
          <Skeleton class="h-9 w-full sm:w-28 pointer-coarse:min-h-11" />
        </template>
      </FilterBar>
      <!-- 表头紧贴首行，容器宽度（而非视口）决定是否折卡。 -->
      <div class="@container min-w-0">
        <div class="hidden @min-stack:block">
          <div class="flex h-10 items-center gap-4 border-b px-2" data-skeleton-head>
            <Skeleton v-for="i in columns" :key="i" class="h-4 min-w-0 flex-1" />
          </div>
          <div class="divide-y" data-skeleton-rows>
            <div
              v-for="i in rows"
              :key="i"
              class="flex items-center gap-4 rounded-none px-2"
              :class="rowHeight === 'compact' ? 'h-9' : rowHeight === 'stacked' ? 'h-14 pointer-coarse:min-h-15' : 'h-12 pointer-coarse:min-h-15'"
            >
              <Skeleton v-for="j in columns" :key="j" class="min-w-0 flex-1" :class="j === 1 && rowHeight !== 'compact' ? 'h-8' : 'h-4'" />
            </div>
          </div>
        </div>
        <div class="@min-stack:hidden">
          <MobileCardList
            v-if="mobileFields"
            :rows="[]"
            loading
            :skeleton-count="rows"
            :skeleton-fields="mobileFields"
            :skeleton-actions="mobileActions"
          />
          <div v-else data-skeleton-stack>
            <div v-for="i in rows" :key="i" class="mb-3 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border p-3.5">
              <div class="col-span-2 mb-3 flex items-center justify-between gap-2">
                <Skeleton class="h-5 w-32 max-w-full" />
                <Skeleton v-if="rowHeight !== 'compact'" class="size-8 shrink-0 pointer-coarse:size-11" />
              </div>
              <div v-for="j in columns - (rowHeight === 'compact' ? 1 : 2)" :key="j" class="grid gap-0.5">
                <Skeleton class="h-3.5 w-1/2" />
                <Skeleton class="h-5" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="pager" class="flex h-8 items-center justify-between gap-4" :class="pagerClass ?? 'mt-4'" data-skeleton-pager>
        <Skeleton class="h-5 w-20" />
        <Skeleton class="h-8 w-24 sm:w-28" />
      </div>
    </component>
  </component>
</template>
