<script setup lang="ts">
defineProps<{ items: { value: string; label: string }[] }>()
</script>

<template>
  <ul class="hr-stats">
    <li v-for="item in items" :key="item.label">
      <strong>{{ item.value }}</strong>
      <span>{{ item.label }}</span>
    </li>
  </ul>
</template>
