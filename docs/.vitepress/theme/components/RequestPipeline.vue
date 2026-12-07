<script setup lang="ts">
defineProps<{ steps: { title: string; body: string }[]; note: string }>()
</script>

<template>
  <div class="hr-pipeline">
    <ol class="hr-pipeline__list">
      <li v-for="(step, i) in steps" :key="step.title">
        <span class="hr-pipeline__num">{{ String(i + 1).padStart(2, '0') }}</span>
        <h3>{{ step.title }}</h3>
        <p>{{ step.body }}</p>
      </li>
    </ol>
    <p class="hr-pipeline__note">{{ note }}</p>
  </div>
</template>
