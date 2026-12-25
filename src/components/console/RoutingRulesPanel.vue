<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp, Inbox, SquarePen, Trash2, TriangleAlert } from 'lucide'
import { MorphIcon } from 'morphicons/vue'
import { routingApi } from '@/api'
import type { ErrorRuleDto } from '@/api'
import { useAsyncData } from '@/composables/useAsyncData'
import { useClientPager } from '@/composables/useClientPager'
import { useConfirm } from '@/composables/useConfirm'
import { COL } from '@/lib/columns'
import { LoadingOverlay, NumberInput, PagerBar, RowActions, SettingsSwitchRow, StackTable, TablePanelSkeleton, TruncatedText } from '@/lib/components'
import { DIALOG_WIDTH } from '@/lib/dialog'
import { EMPTY_VALUE } from '@/lib/format'
import { formatNumber } from '@/lib/money'
import { notifyFromApiError, notifySuccess } from '@/lib/notify'
import { t } from '@/locales'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'

const { ask } = useConfirm()

async function toggleRule(r: ErrorRuleDto, on: boolean): Promise<void> {
  try {
    await routingApi.updateErrorRule(r.id, {
      name: r.name,
      priority: r.priority,
      match_status: r.match_status,
      match_code: r.match_code,
      match_keyword: r.match_keyword,
      failure_class: r.failure_class,
      is_active: on,
    })
    void rulesHandle.run()
  }
  catch (e) {
    notifyFromApiError(e)
  }
}

// ─── 归因规则 ────────────────────────────────────────────────────────────────
const rulesHandle = useAsyncData((signal) => routingApi.errorRules(signal))
const rules = computed<ErrorRuleDto[]>(() => rulesHandle.data.value ?? [])
const { page: rulePage, pageSize: rulePageSize, paged: rulesPaged, total: rulesTotal } = useClientPager(() => rules.value)
// UNBITRIUM_V1 D4:词面与后端闭集等值(= drivers-trait FailureClass::as_str;
// admin.rs 规则校验同源)。旧形 'transient/…' 六词不在后端词表内 ⇒ UI 创建的
// 规则恒不生效(apply_rule_class 不识别)—— 不合规缺陷随本批收口。
const FAILURE_CLASSES = [
  'credential', 'quota', 'capacity', 'model_unavailable', 'unsupported_param',
  'invalid_payload', 'upstream_server_error', 'transport', 'parse',
  'build_request', 'unsupported', 'envelope_unrecognized', 'billing',
  'upstream_rejected',
] as const

const ruleDialogOpen = ref(false)
const ruleEditing = ref<ErrorRuleDto | null>(null)
const ruleForm = ref({
  name: '',
  priority: 100,
  match_status: '',
  match_code: '',
  match_keyword: '',
  failure_class: 'parse',
  is_active: true,
  // HYDRARGYUM_V1 D6d(令③ / 审计 V-009/V-015):三输出列(空 = 沿用现行为)
  stable_code: '',
  message_override: '',
  client_visible: true,
})
const ruleBusy = ref(false)

function openRuleCreate(): void {
  ruleEditing.value = null
  ruleForm.value = { name: '', priority: 100, match_status: '', match_code: '', match_keyword: '', failure_class: 'parse', is_active: true, stable_code: '', message_override: '', client_visible: true }
  ruleDialogOpen.value = true
}
function openRuleEdit(r: ErrorRuleDto): void {
  ruleEditing.value = r
  ruleForm.value = {
    name: r.name ?? '',
    priority: r.priority,
    match_status: r.match_status === null ? '' : String(r.match_status),
    match_code: r.match_code ?? '',
    match_keyword: r.match_keyword ?? '',
    failure_class: r.failure_class,
    is_active: r.is_active,
    stable_code: r.stable_code ?? '',
    message_override: r.message_override ?? '',
    client_visible: r.client_visible ?? true,
  }
  ruleDialogOpen.value = true
}

async function saveRule(): Promise<void> {
  if (ruleBusy.value) return
  const statusRaw = ruleForm.value.match_status.trim()
  const body = {
    name: ruleForm.value.name === '' ? undefined : ruleForm.value.name,
    priority: ruleForm.value.priority,
    match_status: statusRaw === '' ? null : Number(statusRaw),
    match_code: ruleForm.value.match_code === '' ? null : ruleForm.value.match_code,
    match_keyword: ruleForm.value.match_keyword === '' ? null : ruleForm.value.match_keyword,
    failure_class: ruleForm.value.failure_class,
    is_active: ruleForm.value.is_active,
    // 空串 = 清除(服务端三态:缺省不改 / null 清除 / 值覆写)
    stable_code: ruleForm.value.stable_code === '' ? null : ruleForm.value.stable_code,
    message_override: ruleForm.value.message_override === '' ? null : ruleForm.value.message_override,
    client_visible: ruleForm.value.client_visible,
  }
  ruleBusy.value = true
  try {
    if (ruleEditing.value) {
      await routingApi.updateErrorRule(ruleEditing.value.id, body)
      notifySuccess('routing.ruleSaved')
    }
    else {
      await routingApi.createErrorRule(body)
      notifySuccess('routing.ruleCreated')
    }
    ruleDialogOpen.value = false
    void rulesHandle.run()
  }
  catch (e) {
    notifyFromApiError(e)
  }
  finally {
    ruleBusy.value = false
  }
}

async function deleteRule(r: ErrorRuleDto): Promise<void> {
  const ok = await ask({
    title: t('routing.ruleDeleteTitle', { name: r.name ?? String(r.id) }),
    body: t('routing.ruleDeleteBody'),
    confirmText: t('common.delete'),
  })
  if (!ok) return
  try {
    await routingApi.deleteErrorRule(r.id)
    notifySuccess('routing.ruleDeleted')
    void rulesHandle.run()
  }
  catch (e) {
    notifyFromApiError(e)
  }
}

// 拖拽和键盘移动都要提交完整顺序，不能把当前页的行号当成全局下标。
const ruleOffset = computed(() => (rulePage.value - 1) * rulePageSize.value)
const dragIndex = ref<number | null>(null)
const reordering = ref(false)
async function moveRule(from: number | null, target: number): Promise<void> {
  dragIndex.value = null
  if (from === null || from === target || target < 0 || target >= rules.value.length || reordering.value) return
  const ids = rules.value.map(rule => rule.id)
  const [moved] = ids.splice(from, 1)
  if (moved === undefined) return
  ids.splice(target, 0, moved)
  reordering.value = true
  try {
    await routingApi.reorderErrorRules(ids)
    notifySuccess('routing.rulesReordered')
    await rulesHandle.run()
  }
  catch (e) {
    notifyFromApiError(e)
  }
  finally {
    reordering.value = false
  }
}
</script>

<template>
  <Card>
    <CardContent class="relative">
      <div class="mb-3 flex justify-end">
        <Button
          size="sm"
          data-testid="routing-rule-create"
          @click="openRuleCreate"
        >
          {{ t('routing.ruleCreate') }}
        </Button>
      </div>
      <TablePanelSkeleton
        v-if="rulesHandle.phase.value === 'loading'"
        bare
        :gap="0"
        :rows="rulePageSize"
        :toolbar="false"
      />
      <Empty
        v-else-if="rulesHandle.phase.value === 'error'"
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
        v-else-if="rulesHandle.phase.value === 'empty'"
        class="py-8"
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MorphIcon :icon="Inbox" reducedMotion="user" />
          </EmptyMedia>
          <EmptyTitle>{{ t('routing.rulesEmpty') }}</EmptyTitle>
        </EmptyHeader>
      </Empty>
      <StackTable
        v-else
        :caption="t('routing.tabRules')"
      >
        <TableHeader>
          <TableRow>
            <TableHead :class="COL.num.cls" data-col-display="metric" data-col-priority="secondary">{{ t('routing.colPriority') }}</TableHead>
            <TableHead :class="COL.name.cls" data-col-display="identity">{{ t('routing.colName') }}</TableHead>
            <TableHead :class="COL.badge.cls" data-col-display="metric">{{ t('routing.colMatch') }}</TableHead>
            <TableHead :class="COL.badge.cls" data-col-display="metric-wide" data-col-priority="secondary">{{ t('routing.colFailureClass') }}</TableHead>
            <TableHead :class="COL.num.cls" data-col-display="metric" data-col-priority="secondary">{{ t('routing.colHits') }}</TableHead>
            <TableHead :class="COL.state.cls" data-col-kind="state" data-col-display="control">{{ t('common.status') }}</TableHead>
            <TableHead :class="COL.action.cls" data-col-display="action" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="(r, i) in rulesPaged"
            :key="r.id"
            :draggable="!reordering"
            data-testid="routing-rule-row"
            @dragstart="dragIndex = ruleOffset + i"
            @dragend="dragIndex = null"
            @dragover.prevent
            @drop.prevent="moveRule(dragIndex, ruleOffset + i)"
          >
            <TableCell :class="COL.num.cls">
              {{ r.priority }}
            </TableCell>
            <TableCell :class="COL.name.cls">
              <TruncatedText :text="r.name ?? EMPTY_VALUE" />
            </TableCell>
            <TableCell :class="COL.badge.cls">
              <TruncatedText
                class="font-mono text-xs"
                :text="[r.match_status !== null ? `status=${r.match_status}` : null,
                        r.match_code, r.match_keyword].filter(Boolean).join(' & ') || EMPTY_VALUE"
              />
            </TableCell>
            <TableCell :class="COL.badge.cls">
              <Badge variant="outline">{{ r.failure_class }}</Badge>
            </TableCell>
            <TableCell :class="COL.num.cls">
              {{ formatNumber(r.hit_count) }}
            </TableCell>
            <!-- THULIUM_V1 D8(令⑤):删「开/关」Badge 双载体,换裸 Switch ——
                 与同页策略表(`routing-policy-active-*`)同轨;testid 便于断言 -->
            <TableCell :class="COL.state.cls">
              <span class="flex justify-end">
                <Switch
                  :model-value="r.is_active"
                  :aria-label="t('routing.colActive')"
                  :data-testid="`routing-rule-active-${r.id}`"
                  @update:model-value="(v) => void toggleRule(r, v === true)"
                />
              </span>
            </TableCell>
            <TableCell :class="COL.action.cls">
              <RowActions
                :items="[
                  { key: 'edit', label: t('common.edit'), icon: SquarePen, onSelect: () => openRuleEdit(r) },
                  { key: 'up', label: t('common.up'), icon: ArrowUp, disabled: reordering || ruleOffset + i === 0, onSelect: () => void moveRule(ruleOffset + i, ruleOffset + i - 1) },
                  { key: 'down', label: t('common.down'), icon: ArrowDown, disabled: reordering || ruleOffset + i === rulesTotal - 1, onSelect: () => void moveRule(ruleOffset + i, ruleOffset + i + 1) },
                  { key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, onSelect: () => void deleteRule(r) },
                ]"
              />
            </TableCell>
          </TableRow>
        </TableBody>
      </StackTable>
      <PagerBar
        v-if="rulesHandle.phase.value === 'ready'"
        v-model:page="rulePage"
        v-model:page-size="rulePageSize"
        class="mt-4"
        :total="rulesTotal"
      />
      <LoadingOverlay :active="reordering || (rulesHandle.loadedOnce.value && rulesHandle.loading.value)" />
    </CardContent>
  </Card>

  <!-- 归因规则新建/编辑弹窗 -->
  <Dialog
    :open="ruleDialogOpen"
    @update:open="(v: boolean) => (ruleDialogOpen = v)"
  >
    <DialogContent :class="DIALOG_WIDTH.lg">
      <DialogHeader>
        <DialogTitle>
          {{ ruleEditing ? t('routing.ruleEditTitle') : t('routing.ruleCreateTitle') }}
        </DialogTitle>
      </DialogHeader>
      <div class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div class="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <FieldLabel for="routing-rule-name">{{ t('routing.colName') }}</FieldLabel>
          <Input
            id="routing-rule-name"
            v-model="ruleForm.name"
            data-testid="routing-rule-name"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
          <FieldLabel for="routing-rule-priority">{{ t('routing.colPriority') }}</FieldLabel>
          <NumberInput
            id="routing-rule-priority"
            v-model="ruleForm.priority"
            data-testid="routing-rule-priority"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
          <FieldLabel for="routing-rule-status">{{ t('routing.matchStatus') }}</FieldLabel>
          <Input
            id="routing-rule-status"
            v-model="ruleForm.match_status"
            data-testid="routing-rule-status"
            :placeholder="t('common.optional')"
            inputmode="numeric"
            autocomplete="off"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
          <FieldLabel for="routing-rule-code">{{ t('routing.matchCode') }}</FieldLabel>
          <Input
            id="routing-rule-code"
            v-model="ruleForm.match_code"
            data-testid="routing-rule-code"
            :placeholder="t('common.optional')"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
          <FieldLabel for="routing-rule-keyword">{{ t('routing.matchKeyword') }}</FieldLabel>
          <Input
            id="routing-rule-keyword"
            v-model="ruleForm.match_keyword"
            data-testid="routing-rule-keyword"
            :placeholder="t('common.optional')"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <FieldLabel for="routing-rule-class">{{ t('routing.colFailureClass') }}</FieldLabel>
          <Select v-model="ruleForm.failure_class">
            <SelectTrigger
              id="routing-rule-class"
              data-testid="routing-rule-class"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="c in FAILURE_CLASSES"
                :key="c"
                :value="c"
              >
                {{ c }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <!-- HYDRARGYUM_V1 D6d(令③ / 审计 V-009/V-015):三输出列 -->
        <div class="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <FieldLabel for="routing-rule-stable-code">{{ t('routing.ruleStableCode') }}</FieldLabel>
          <Input
            id="routing-rule-stable-code"
            v-model="ruleForm.stable_code"
            data-testid="routing-rule-stable-code"
            :placeholder="t('routing.ruleStableCodePlaceholder')"
            autocomplete="off"
          />
        </div>
        <div class="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <FieldLabel for="routing-rule-message">{{ t('routing.ruleMessageOverride') }}</FieldLabel>
          <Textarea
            id="routing-rule-message"
            v-model="ruleForm.message_override"
            data-testid="routing-rule-message"
            :placeholder="t('routing.ruleMessageOverridePlaceholder')"
          />
        </div>
        <SettingsSwitchRow
          class="py-0 sm:col-span-2"
          for-id="routing-rule-client-visible"
          :label="t('routing.ruleClientVisible')"
          :checked="ruleForm.client_visible"
          @update:checked="v => ruleForm.client_visible = v"
        />
        <SettingsSwitchRow
          class="py-0 sm:col-span-2"
          for-id="routing-rule-active"
          :label="t('routing.colActive')"
          :checked="ruleForm.is_active"
          @update:checked="v => ruleForm.is_active = v"
        />
      </div>
      <DialogFooter>
        <Button
          variant="outline"
          @click="ruleDialogOpen = false"
        >
          {{ t('common.cancel') }}
        </Button>
        <Button
          data-testid="routing-rule-save"
          :disabled="ruleBusy"
          @click="() => void saveRule()"
        >
          {{ t('common.save') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
