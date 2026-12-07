<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import { DRIVERS } from '../../data/drivers'

const { lang } = useData()

const labels: Record<string, Record<string, string>> = {
  en: { driver: 'Driver', protocols: 'Protocols', base: 'Built-in base URLs', capabilities: 'Capabilities', catalog: 'catalog', balance: 'balance' },
  'zh-CN': { driver: '驱动', protocols: '协议', base: '内置 Base URL', capabilities: '能力', catalog: '目录', balance: '余额' },
  ja: { driver: 'ドライバー', protocols: 'プロトコル', base: '組み込み Base URL', capabilities: '機能', catalog: 'カタログ', balance: '残高' },
  ko: { driver: '드라이버', protocols: '프로토콜', base: '내장 Base URL', capabilities: '기능', catalog: '카탈로그', balance: '잔액' },
  'pt-PT': { driver: 'Driver', protocols: 'Protocolos', base: 'Base URLs integrados', capabilities: 'Capacidades', catalog: 'catálogo', balance: 'saldo' },
}

const t = computed(() => labels[lang.value] || labels.en)
</script>

<template>
  <div class="hr-table-wrap hr-driver-wrap" tabindex="0" role="region" aria-label="Driver table">
    <table class="hr-compare hr-drivers" tabindex="0">
      <thead>
        <tr>
          <th scope="col">{{ t.driver }}</th>
          <th scope="col">{{ t.protocols }}</th>
          <th scope="col">{{ t.base }}</th>
          <th scope="col">{{ t.capabilities }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="driver in DRIVERS" :key="driver.crate">
          <th scope="row">
            <code>{{ driver.crate }}</code>
            <span class="hr-driver-names">{{ driver.names.join(' · ') }}</span>
          </th>
          <td :data-label="t.protocols"><code v-for="p in driver.protocols" :key="p" class="hr-driver-name">{{ p }}</code></td>
          <td class="hr-driver-base" :data-label="t.base">
            <span v-if="!driver.endpoints.length">manual</span>
            <span v-for="part in driver.endpoints" :key="part">{{ part }}</span>
          </td>
          <td class="hr-driver-cap" :data-label="t.capabilities">
            <span>{{ t.catalog }} {{ driver.catalog === 'live' ? '✓' : '—' }}</span>
            <span>{{ t.balance }} {{ driver.balance === 'yes' ? '✓' : '—' }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
