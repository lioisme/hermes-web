<script setup lang="ts">
/**
 * 钱包流水面板：全部用户钱包交易（`GET /admin/wallet/transactions`），
 * 类型等值 + 用户名模糊筛选 + 分页。平台侧没有独立钱包；本面板是用户资金
 * 流水的唯一管理面。
 *
 * 独立业务件 = 组件工厂契约（页面经 `@/lib/components` 消费）；表体上收
 * `WalletTransactionsTable` 统一件；本件只承载筛选 + 分页 + 空态。
 */
import { computed, ref, watch } from 'vue'
import { refDebounced } from '@vueuse/core'
import { paymentAdminApi } from '@/api'
import { SEARCH_DEBOUNCE_MS } from '@/lib/list'
import { useAsyncData } from '@/composables/useAsyncData'
import { useListEvents } from '@/composables/useListEvents'
import { useUiStore } from '@/stores/ui'
import { t } from '@/locales'
import { WALLET_KINDS } from '@/lib/domain/walletKind'
import { FilterBar, FilterSelect, LoadingOverlay, PagerBar, SearchInput, WalletTransactionsTable } from '@/lib/components'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import TablePanelSkeleton from '@/components/app/TablePanelSkeleton.vue'

const ui = useUiStore()
const page = ref(1)
const pageSize = computed({ get: () => ui.listPageSize, set: v => { ui.listPageSize = v; page.value = 1 } })
const kind = ref('')
const query = ref('')
/** 类型筛选闭集 = `lib/walletKind.ts::WALLET_KINDS` 单源（UNHEXTRIUM W7：补 redeem）。 */
const LEDGER_KINDS = WALLET_KINDS
const kindFilterOptions = computed(() => [
  { value: 'all', label: t('platformAccount.ledgerAllKinds') },
  ...LEDGER_KINDS.map(k => ({ value: k.value, label: t(k.labelKey) })),
])

const search = refDebounced(computed(() => query.value.trim()), SEARCH_DEBOUNCE_MS)
watch([kind, search], () => { page.value = 1 }, { flush: 'sync' })
const listReady = useListEvents('wallet', () => ledger.run(), { admin: true })
const ledger = useAsyncData(signal => paymentAdminApi.allWalletTransactions({
  page: page.value,
  pageSize: pageSize.value,
  kind: kind.value || undefined,
  q: search.value || undefined,
}, signal), {
  immediate: listReady,
  queryKey: ['admin-wallet-ledger', kind, search, page, pageSize],
  arrayKey: 'transactions',
})
const rows = computed(() => ledger.data.value?.transactions ?? [])
const total = computed(() => ledger.data.value?.total ?? 0)
const { loadedOnce, phase } = ledger
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>
        {{ t('platformAccount.ledger') }}
      </CardTitle>
    </CardHeader>
    <CardContent class="flex flex-col gap-4 pt-6">
      <!-- UNHEXBIUM W1(令①):筛选行唯一容器 = FilterBar(旧形态 CardHeader 补 flex-row 反例) -->
      <FilterBar>
        <FilterSelect
          width="w-full justify-between font-normal sm:w-48"
          :model-value="kind === '' ? 'all' : kind"
          :options="kindFilterOptions"
          :label="t('platformAccount.txnType')"
          testid="platform-ledger-kind-filter"
          @update:model-value="(v) => { kind = v === 'all' ? '' : v }"
        />
        <SearchInput
          v-model="query"
          :placeholder="t('platformAccount.ledgerSearch')"
          testid="platform-ledger-search"
          width="w-full sm:w-48"
        />
      </FilterBar>
      <LoadingOverlay :active="phase === 'loading' && loadedOnce" />
      <TablePanelSkeleton v-if="phase === 'loading'" bare :gap="0" :rows="pageSize" :columns="6" :toolbar="false" />
      <Empty v-else-if="phase === 'error'">
        <EmptyHeader>
          <EmptyTitle>{{ t('common.loadingError') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <Empty v-else-if="phase === 'empty'">
        <EmptyHeader>
          <EmptyTitle>{{ t('platformAccount.emptyLedger') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <WalletTransactionsTable v-else :rows="rows" show-user caption="platform-wallet-ledger" />
      <PagerBar
        v-if="phase !== 'loading'"
        class="mt-4"
        :page="page"
        :page-size="pageSize"
        :total="total"
        @update:page="(p: number) => (page = p)"
        @update:page-size="(s2: number) => (pageSize = s2)"
      />
    </CardContent>
  </Card>
</template>
