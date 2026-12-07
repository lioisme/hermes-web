<script setup lang="ts">
import FeatureIcon from './FeatureIcon.vue'

defineProps<{ items: { icon: string; title: string; body: string }[] }>()
</script>

<template>
  <div class="hr-features">
    <article v-for="(item, i) in items" :key="item.title" class="hr-feature">
      <div class="hr-feature__head">
        <FeatureIcon :name="item.icon" />
        <span class="hr-feature__index">{{ String(i + 1).padStart(2, '0') }}</span>
      </div>
      <h3>{{ item.title }}</h3>
      <p>{{ item.body }}</p>
    </article>
  </div>
</template>
