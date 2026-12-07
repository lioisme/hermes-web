<script setup lang="ts">
defineProps<{
  hermes: string
  typical: string
  rows: { label: string; hermes: string; typical: string }[]
  footnote: string
}>()
</script>

<template>
  <div class="hr-table-wrap" tabindex="0" role="region" aria-label="Comparison table">
    <table class="hr-compare" tabindex="0">
      <thead>
        <tr>
          <th scope="col"><span class="hr-sr">Criterion</span></th>
          <th scope="col">{{ hermes }}</th>
          <th scope="col">{{ typical }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.label">
          <th scope="row">{{ row.label }}</th>
          <td :data-label="hermes"><span class="hr-compare__mark" aria-hidden="true"></span>{{ row.hermes }}</td>
          <td :data-label="typical">{{ row.typical }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="hr-footnote">{{ footnote }}</p>
</template>
