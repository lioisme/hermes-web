<script setup lang="ts">
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTabView } from '@/composables/useTabView'
import {
  ErrorRegistryCard, PageHeader, ProtocolsCard, RoutingAccountsPanel,
  RoutingHealthPanel, RoutingReplayPanel, RoutingRulesPanel,
} from '@/lib/components'
import { t } from '@/locales'

const TABS = ['rules', 'registry', 'protocols', 'health', 'accounts', 'replay'] as const
const { tab } = useTabView(TABS, 'rules')
const TAB_KEYS = {
  rules: 'routing.tabRules',
  registry: 'routing.tabRegistry',
  protocols: 'routing.tabProtocols',
  health: 'routing.tabHealth',
  accounts: 'routing.tabAccounts',
  replay: 'routing.tabReplay',
} as const
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="t('nav.routingGovernance')" />
    <!-- 未选中的面板不挂载，深链直达时也只发当前面板的请求。 -->
    <Tabs v-model="tab" class="min-w-0 gap-6">
      <TabsList class="h-auto! max-w-full flex-wrap gap-1" :aria-label="t('nav.routingGovernance')">
        <TabsTrigger
          v-for="item in TABS"
          :key="item"
          :value="item"
          class="h-9!"
          :data-testid="`routing-tab-${item}`"
        >
          {{ t(TAB_KEYS[item]) }}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="rules">
        <RoutingRulesPanel />
      </TabsContent>
      <TabsContent value="registry">
        <ErrorRegistryCard />
      </TabsContent>
      <TabsContent value="protocols">
        <ProtocolsCard />
      </TabsContent>
      <TabsContent value="health">
        <RoutingHealthPanel />
      </TabsContent>
      <TabsContent value="accounts">
        <RoutingAccountsPanel />
      </TabsContent>
      <TabsContent value="replay">
        <RoutingReplayPanel />
      </TabsContent>
    </Tabs>
  </div>
</template>
