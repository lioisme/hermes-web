<script setup lang="ts">
import { Inbox, LayoutGrid, Table2, TriangleAlert } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { RouterLink } from 'vue-router'
import { gatewayApi, modelTagsApi } from '@/api'
import type { CatalogModelDto } from '@/api'
import AuthShell from '@/components/layout/AuthShell.vue'
import { useAsyncData } from '@/composables/useAsyncData'
import { t } from '@/locales'
import { CopyButton, LoadingOverlay } from '@/lib/components'
import { FilterBar, FilterSelect, PageHeader, SearchInput } from '@/lib/components'
import { PricingModeBadge } from '@/lib/components'
import { TruncatedText } from '@/lib/components'
import { MobileCard, MobileCardField, MobileCardList, ModelIcon, PagerBar } from '@/lib/components'
import { COL, MODEL_STICKY_CLS as LIB_MODEL_STICKY_CLS, TABLE_STACK_MAX_PX } from '@/lib/columns'
import { UptimeBars } from '@/lib/components'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Badge } from '@/components/ui/badge'
import { TablePanelSkeleton } from '@/lib/components'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { EMPTY_VALUE, formatLatency, formatThroughputTps } from '@/lib/format'
import { formatUsd } from '@/lib/money'
import { HScroll, StackTable } from '@/lib/components'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/**
 * 门户「模型目录」(GERMANIUM_V1 D5,业主令③)。
 *
 * 数据源改吃**自有目录面** `/api/v1/catalog/models`:价格 / 倍率 / 可用率 / 成功率
 * 是平台经营事实,不得塞进 OpenAI 方言的官方四字段信封(ADR-GE5);两面同一集合
 * 由同一条可服务性谓词保证(V140/V16,判据 = `contract.rs::germanium_catalog_*`)。
 *
 * **HOLMIUM_V1 D6(第六十五次业主令⑥)**:按模型名称/价格排序功能**整链退役**
 * (令原文「删除按模型名称、价格等的排序功能以及相关的底层支持」)。表头回归
 * 纯标签,顺序 = 服务端自然序;防回潮防线 = `models-no-sort.spec.ts`。
 *
 * **UNBISEPTIUM D6(WO-126 令⑥)**:列重构 —— 模型名称、计价模式、输入/M、
 * 输出/M、缓存读取/M、延迟、吞吐量(Token/S)、状态;类型与可用率两列退役
 * (类型过滤器随列同撤),价格**仅显最终价**(原价/划线与双行制退役);
 * 延迟/吞吐 = 服务端 rollup 聚合出数(`catalog.rs::catalog_latency_stats`,
 * 迁移 158;窗口 = `catalog_window_hours`(UNTRITRIUM 批4 小时化))。per_request 行:按次最终价入
 * 输入/M 列位(计价模式徽章辨义),输出/缓存列「—」。
 */
// 窗口时长与桶数无关：一刻钟桶仍显示小时，整日窗才换算为天。
function uptimeWindowText(u: CatalogModelDto['uptime']): string | undefined {
  if (!u) return undefined
  return u.grain === 'day' && u.window_hours % 24 === 0
    ? t('models.uptimeWindowDays', { n: u.window_hours / 24 })
    : t('models.uptimeWindowHours', { n: u.window_hours })
}

// UNTRIPENTIUM_V1(133次令⑤):目录指标时间窗**可选**(默认近 3 小时 = 服务端
// 设置键 `catalog_window_hours` 缺省)。`windowHours = null` = 未选择(不落参,
// 随服务端缺省);选择后按请求落参并重取;选中态展示恒 = 出参 `window_hours`
// (服务端单源,与 windowLabel 同源,禁前端第二份真值)。
const WINDOW_OPTIONS = [1, 3, 6, 12, 24, 72, 168] as const
const windowHours = ref<number | null>(null)
// BERKELIUM_V1 D8(令⑦):arrayKey 声明载荷数组 ⇒ `phase` 四相位可判(骨架/空态互斥)。
// UNTRIENNIUM_V1 令⑪根修:取数闭包补传 `window_hours` —— 旧闭包只带 signal,
// 切窗只是同 URL 重取服务端缺省窗(筛选器摆设的根因)。
const catalogHandle = useAsyncData(signal => gatewayApi.catalogModels({ window_hours: windowHours.value ?? undefined, signal }), { arrayKey: 'data' })
const models = computed(() => catalogHandle.data.value?.data ?? [])
/** 公共标签库(启用项;候选集唯一来源;失败回落目录并集)。 */
const tagHandle = useAsyncData(signal => modelTagsApi.publicList(signal))

const effectiveWindow = computed(() => windowHours.value ?? catalogHandle.data.value?.window_hours ?? 3)
const windowOptions = computed(() =>
  [...new Set<number>([...WINDOW_OPTIONS, effectiveWindow.value])].sort((a, b) => a - b),
)
function windowOptionLabel(hours: number): string {
  return hours >= 48 && hours % 24 === 0
    ? t('models.statsWindow', { days: hours / 24 })
    : t('models.statsWindowHours', { hours })
}
const windowFilterOptions = computed(() =>
  windowOptions.value.map(hours => ({ value: String(hours), label: windowOptionLabel(hours) })),
)
watch(windowHours, () => { void catalogHandle.run() })

// 手动选择只在本页有效；选择前随列表容器而非视口切换，与 StackTable 同一断点。
const listHost = ref<HTMLElement | null>(null)
function isNarrow(px: number): boolean {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  return px > 0 && px < (TABLE_STACK_MAX_PX / 16) * rem
}
// 初值按视口预判，挂载后再由容器宽校准；RO 回调只记宽度，换视图延到下一帧，避免 ResizeObserver loop 警告。
const narrow = ref(isNarrow(window.innerWidth))
const { width } = useElementSize(listHost, { width: window.innerWidth, height: 0 }, { box: 'border-box' })
let narrowFrame = 0
watch(width, (px) => {
  if (!px) return
  cancelAnimationFrame(narrowFrame)
  narrowFrame = requestAnimationFrame(() => { narrow.value = isNarrow(px) })
})
onBeforeUnmount(() => cancelAnimationFrame(narrowFrame))
const manualView = ref<'table' | 'cards'>()
const view = computed(() => manualView.value ?? (narrow.value ? 'cards' : 'table'))

const query = defineModel<string>('query', { default: '' })

// UNQUADNILIUM_V1 令⑦:目录筛选 = 厂商(vendor_key)+ 类型(model_tier);'' = 全部
// (reka Select 'all' 哨兵,UsageAdminPage 同范式)。类型闭集 = normal/test/free,
// 词面复用 virtualModels.tier* 既有键(零额外新键)。
const filterVendor = ref('')
const filterType = ref('')
const filterModality = ref('')
const filterTag = ref('')
const vendorOptions = computed(() => {
  const seen = new Map<string, string>()
  for (const m of models.value) {
    if (m.vendor_key && !seen.has(m.vendor_key)) seen.set(m.vendor_key, m.vendor_display_name || m.vendor_key)
  }
  // 顺序 = 服务端自然序(零客户端排序;models-no-sort 镜像判据)
  return [...seen].map(([key, label]) => ({ key, label }))
})
const typeOptions = computed(() => [
  { value: 'normal', label: t('virtualModels.tierNormal') },
  { value: 'test', label: t('virtualModels.tierTest') },
  { value: 'free', label: t('virtualModels.tierFree') },
])
// WO-164 令⑤⑥:模态/标签 facet = 目录数据派生(零硬编码第二份)
const modalityOptions = computed(() => {
  const seen = new Set<string>()
  for (const m of models.value) {
    for (const v of [...(m.input_modalities ?? []), ...(m.output_modalities ?? [])]) seen.add(v)
  }
  return [...seen].sort()
})
const tagOptions = computed(() => {
  const lib = (tagHandle.data.value ?? []).map(tag => tag.name)
  if (lib.length) return lib
  const seen = new Set<string>()
  for (const m of models.value) for (const tag of m.tags ?? []) seen.add(tag)
  return [...seen].sort()
})
const vendorFilterOptions = computed(() => [
  { value: 'all', label: t('models.filterAllVendors') },
  ...vendorOptions.value.map(v => ({ value: v.key, label: v.label })),
])
const typeFilterOptions = computed(() => [
  { value: 'all', label: t('models.filterAllTypes') },
  ...typeOptions.value,
])
const modalityFilterOptions = computed(() => [
  { value: 'all', label: t('models.filterModality') },
  ...modalityOptions.value.map(value => ({ value, label: value })),
])
const tagFilterOptions = computed(() => [
  { value: 'all', label: t('models.filterTag') },
  ...tagOptions.value.map(value => ({ value, label: value })),
])

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  // HOLMIUM_V1 D6(令⑥):排序整链退役 —— 目录顺序 = 服务端自然序(零客户端排序)。
  return models.value.filter((m) => {
    if (q && !m.name.toLowerCase().includes(q)) return false
    if (filterVendor.value && m.vendor_key !== filterVendor.value) return false
    if (filterType.value && m.model_tier !== filterType.value) return false
    if (filterModality.value && ![...(m.input_modalities ?? []), ...(m.output_modalities ?? [])].includes(filterModality.value)) return false
    if (filterTag.value && !(m.tags ?? []).includes(filterTag.value)) return false
    return true
  })
})

/**
 * UNQUADNILIUM_V1 令⑦:模型列 = 行首 sticky 列。WO-141 令①:改用 `lib/columns.ts`
 * 的**响应式** sticky 档(@min-stack: 起粘)—— 页面自有非响应式版让窄屏也 sticky,
 * 与容器宽判据(46rem)脱钩,是横滚/错位观感的成因之一。
 */
const MODEL_STICKY_CLS = LIB_MODEL_STICKY_CLS

const windowLabel = computed(() => windowOptionLabel(effectiveWindow.value))

// 两个视图只消费同一页的展示值，切换不参与查询、筛选和页码重置。
const page = ref(1)
const pageSize = ref(24)
const total = computed(() => filtered.value.length)
const paged = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filtered.value.slice(start, start + pageSize.value).map(m => {
    const perRequest = m.pricing_mode === 'per_request'
    return {
      ...m,
      inputPrice: formatUsd(perRequest ? (m.price_per_request ?? 0) : m.input_price),
      outputPrice: perRequest ? EMPTY_VALUE : formatUsd(m.output_price),
      cachePrice: perRequest ? EMPTY_VALUE : formatUsd(m.cache_price),
      latency: formatLatency(m.latency_ms),
      throughput: formatThroughputTps(m.throughput_tps),
      bars: {
        buckets: m.uptime?.buckets ?? [],
        summary: m.uptime?.summary ?? null,
        windowText: uptimeWindowText(m.uptime),
        windowStart: m.uptime?.window_start ?? null,
        windowEnd: m.uptime?.window_end ?? null,
      },
    }
  })
})
watch([query, pageSize, filterVendor, filterType, filterModality, filterTag], () => { page.value = 1 })

</script>

<template>
  <AuthShell wide brand-to="/">
    <div class="flex min-w-0 flex-col gap-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <PageHeader :title="t('nav.models')" />
        <ToggleGroup
          type="single"
          variant="outline"
          orientation="horizontal"
          :aria-label="t('models.viewMode')"
          :model-value="view"
          @update:model-value="v => { if (v === 'table' || v === 'cards') manualView = v }"
        >
          <ToggleGroupItem value="table" data-testid="models-view-table">
            <MorphIcon :icon="Table2" reducedMotion="user" />
            {{ t('models.viewTable') }}
          </ToggleGroupItem>
          <ToggleGroupItem value="cards" data-testid="models-view-cards">
            <MorphIcon :icon="LayoutGrid" reducedMotion="user" />
            {{ t('models.viewCards') }}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Card>
        <CardContent class="relative flex flex-col gap-4">
          <FilterBar>
            <!-- 时间窗 = 菜单筛选(提供商驱动筛选菜单同件;7 档含服务端缺省并集) -->
            <FilterSelect
              :model-value="String(effectiveWindow)"
              :options="windowFilterOptions"
              :label="windowLabel"
              testid="models-window-filter"
              width="w-full justify-between font-normal sm:w-28"
              @update:model-value="(v) => { windowHours = Number(v) }"
            />
            <FilterSelect
              :model-value="filterVendor === '' ? 'all' : filterVendor"
              :options="vendorFilterOptions"
              :label="t('models.filterVendor')"
              testid="models-vendor-filter"
              width="w-full justify-between font-normal sm:w-44"
              searchable
              @update:model-value="(v) => { filterVendor = v === 'all' ? '' : v }"
            >
              <template #icon="{ option }">
                <ModelIcon
                  v-if="option && option.value !== 'all'"
                  :model-vendor-key="option.value"
                  size="size-4"
                />
              </template>
            </FilterSelect>
            <FilterSelect
              :model-value="filterType === '' ? 'all' : filterType"
              :options="typeFilterOptions"
              :label="t('models.filterType')"
              testid="models-type-filter"
              width="w-full justify-between font-normal sm:w-28"
              @update:model-value="(v) => { filterType = v === 'all' ? '' : v }"
            />
            <FilterSelect
              :model-value="filterModality === '' ? 'all' : filterModality"
              :options="modalityFilterOptions"
              :label="t('models.filterModality')"
              testid="models-modality-filter"
              width="w-full justify-between font-normal sm:w-28"
              @update:model-value="(v) => { filterModality = v === 'all' ? '' : v }"
            />
            <FilterSelect
              :model-value="filterTag === '' ? 'all' : filterTag"
              :options="tagFilterOptions"
              :label="t('models.filterTag')"
              testid="models-tag-filter"
              width="w-full justify-between font-normal sm:w-40"
              @update:model-value="(v) => { filterTag = v === 'all' ? '' : v }"
            />
            <SearchInput
              v-model="query"
              :placeholder="t('common.search')"
              testid="models-search"
              width="w-full sm:w-44"
            />
          </FilterBar>
          <div ref="listHost" class="@container min-w-0">
            <template v-if="catalogHandle.phase.value === 'loading'">
              <MobileCardList v-if="view === 'cards'" :rows="paged" loading class="grid @min-stack:grid-cols-2" />
              <TablePanelSkeleton
                v-else
                bare
                :gap="0"
                :rows="pageSize"
                row-height="two-line"
                :toolbar="false"
                :pager="false"
              />
            </template>
            <Empty
              v-else-if="catalogHandle.phase.value === 'error'"
              class="py-10"
            >
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MorphIcon :icon="TriangleAlert" reducedMotion="user" />
                </EmptyMedia>
                <EmptyTitle>{{ t('common.loadingError') }}</EmptyTitle>
              </EmptyHeader>
            </Empty>
            <Empty
              v-else-if="catalogHandle.phase.value === 'empty' || filtered.length === 0"
              class="py-10"
            >
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MorphIcon :icon="Inbox" reducedMotion="user" />
                </EmptyMedia>
                <!-- ZINC_V1 D4（令⑤；审计 ZN-18）：空态**分因** —— 旧形态两种完全不同的
                     处境共用一句「暂无可用模型」，业主只能猜（本轮令⑤ 的原话就是猜「是不是
                     没有上游对接」）。分因后「无注册」给去向，「筛选无命中」给清除动作。 -->
                <EmptyTitle>{{ models.length === 0 ? t('models.emptyNoModels') : t('models.emptyFiltered') }}</EmptyTitle>
              </EmptyHeader>
              <EmptyContent v-if="models.length === 0">
                <Button
                  as-child
                  variant="outline"
                  size="sm"
                >
                  <RouterLink
                    to="/ecosystem"
                    data-testid="models-empty-producer"
                  >
                    {{ t('models.emptyGoProviders') }}
                  </RouterLink>
                </Button>
              </EmptyContent>
            </Empty>
            <MobileCardList
              v-else-if="view === 'cards'"
              :rows="paged"
              class="grid grid-cols-1 @min-stack:grid-cols-2 @min-stack:divide-y-0 @min-stack:gap-3 @min-stack:border-0"
            >
              <MobileCard
                v-for="m in paged"
                :key="m.id"
                :title="m.name"
                class="min-w-0 @min-stack:rounded-lg @min-stack:border"
                testid="models-mobile-row"
              >
                <template #leading>
                  <ModelIcon class="mt-0.5 shrink-0" :name="m.name" :label="m.name" size="size-4" />
                </template>
                <template #badge>
                  <PricingModeBadge :mode="m.pricing_mode" />
                </template>
                <div v-if="m.tags?.length" class="mb-2 flex flex-wrap gap-1">
                  <Badge v-for="tag in m.tags.slice(0, 6)" :key="tag" variant="secondary" class="max-w-full wrap-anywhere whitespace-normal px-1.5 py-0 text-xs">{{ tag }}</Badge>
                  <span v-if="m.tags.length > 6" class="text-xs text-muted-foreground">+{{ m.tags.length - 6 }}</span>
                </div>
                <div class="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <MobileCardField :label="t('models.columnStatus')" span="full">
                    <UptimeBars v-bind="m.bars" :slots="24" size="sm" />
                  </MobileCardField>
                  <MobileCardField :label="t('virtualModels.columnInputPrice')" mono>
                    {{ m.inputPrice }}
                  </MobileCardField>
                  <MobileCardField :label="t('virtualModels.columnOutputPrice')" mono>
                    {{ m.outputPrice }}
                  </MobileCardField>
                  <MobileCardField :label="t('virtualModels.columnCachePrice')" mono>
                    {{ m.cachePrice }}
                  </MobileCardField>
                  <MobileCardField :label="t('models.columnLatency')">
                    <span class="tabular-nums">{{ m.latency }}</span>
                  </MobileCardField>
                  <MobileCardField :label="t('models.columnThroughput')">
                    <span class="tabular-nums">{{ m.throughput }}</span>
                  </MobileCardField>
                </div>
                <template #actions>
                  <CopyButton :text="m.name" size="icon-sm" label-key="models.copyName" :test-id="`model-copy-${m.id}`" />
                </template>
              </MobileCard>
            </MobileCardList>
            <!-- 仅在窄屏真表档撑开表格宿主；滚动只发生在这一层，不套用请求台账的宽度。 -->
            <HScroll
              v-else
              :active="narrow"
              :role="narrow ? 'region' : undefined"
              :aria-label="narrow ? t('nav.models') : undefined"
              :tabindex="narrow ? 0 : undefined"
              data-testid="models-table-scroll"
            >
              <div class="min-w-4xl @min-stack:min-w-0">
                <StackTable :caption="t('nav.models')">
                  <TableHeader>
                    <TableRow>
                      <TableHead :class="[COL.name.cls, MODEL_STICKY_CLS]" data-col-display="identity">{{ t('models.columnId') }}</TableHead>
                      <TableHead :class="COL.metric.cls" data-col-kind="state" data-col-display="multi">{{ t('models.columnStatus') }}</TableHead>
                      <TableHead :class="COL.badge.cls" data-col-priority="secondary">{{ t('metrics.billingMode') }}</TableHead>
                      <TableHead :class="COL.num.cls">{{ t('virtualModels.columnInputPrice') }}</TableHead>
                      <TableHead :class="COL.num.cls">{{ t('virtualModels.columnOutputPrice') }}</TableHead>
                      <TableHead :class="COL.num.cls" data-col-priority="secondary">{{ t('virtualModels.columnCachePrice') }}</TableHead>
                      <TableHead :class="COL.num.cls">{{ t('models.columnLatency') }}</TableHead>
                      <TableHead :class="COL.num.cls" data-col-priority="secondary">{{ t('models.columnThroughput') }}</TableHead>
                    </TableRow>
                  </TableHeader><TableBody>
                    <TableRow
                      v-for="m in paged"
                      :key="m.id"
                      v-memo="[m]"
                      data-testid="models-row"
                    >
                      <TableCell :class="[COL.name.cls, MODEL_STICKY_CLS]">
                        <div class="flex min-w-0 flex-col gap-0.5">
                          <span class="flex items-center gap-1.5">
                            <ModelIcon
                              class="shrink-0"
                              :name="m.name"
                              :label="m.name"
                              size="size-4"
                            />
                            <TruncatedText class="min-w-0" :text="m.name" />
                            <CopyButton
                              :text="m.name"
                              size="icon-sm"
                              label-key="models.copyName"
                              :test-id="`model-copy-${m.id}`"
                            />
                          </span>
                          <span
                            v-if="m.tags?.length"
                            class="flex flex-wrap gap-1"
                          >
                            <Badge
                              v-for="tag in m.tags.slice(0, 3)"
                              :key="tag"
                              variant="secondary"
                              class="max-w-full wrap-anywhere whitespace-normal px-1.5 py-0 text-xs"
                            >
                              {{ tag }}
                            </Badge>
                            <span
                              v-if="m.tags.length > 3"
                              class="text-xs text-muted-foreground"
                            >+{{ m.tags.length - 3 }}</span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell :class="COL.metric.cls">
                        <UptimeBars v-bind="m.bars" :slots="24" size="sm" />
                      </TableCell>
                      <TableCell :class="COL.badge.cls">
                        <PricingModeBadge :mode="m.pricing_mode" />
                      </TableCell>
                      <!-- UNBISEPTIUM D6:三价列 = 仅最终价(原价/划线退役);per_request 行
                           按次最终价入输入列位(计价模式徽章辨义),输出/缓存列「—」 -->
                      <TableCell :class="COL.num.cls">
                        <span class="font-mono tabular-nums">{{ m.inputPrice }}</span>
                      </TableCell>
                      <TableCell :class="COL.num.cls">
                        <span class="font-mono tabular-nums">{{ m.outputPrice }}</span>
                      </TableCell>
                      <TableCell :class="COL.num.cls">
                        <span class="font-mono tabular-nums">{{ m.cachePrice }}</span>
                      </TableCell>
                      <!-- 延迟/吞吐 = 服务端 rollup 聚合(迁移 158;零读数 = 「—」) -->
                      <TableCell :class="COL.num.cls">
                        <span class="tabular-nums">{{ m.latency }}</span>
                      </TableCell>
                      <TableCell :class="COL.num.cls">
                        <span class="tabular-nums">{{ m.throughput }}</span>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </StackTable>
              </div>
            </HScroll>
          </div>
          <LoadingOverlay :active="catalogHandle.loadedOnce.value && catalogHandle.loading.value" />
        </CardContent>
      </Card>
      <!-- AMERICIUM D11(令⑩):目录分页 = 列表控件,不在卡片内;首屏图表数封顶 -->
      <PagerBar
        v-if="total > pageSize"
        :page="page"
        :page-size="pageSize"
        :total="total"
        @update:page="(p: number) => { page = p }"
        @update:page-size="(s: number) => { pageSize = s; page = 1 }"
      />
    </div>
  </AuthShell>
</template>
