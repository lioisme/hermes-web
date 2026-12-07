<script setup lang="ts">
defineProps<{ cards: { title: string; body: string; link: string }[]; hrefs: string[] }>()
</script>

<template>
  <div class="hr-migrate">
    <article v-for="(card, i) in cards" :key="card.title" class="hr-migrate__card">
      <span class="hr-migrate__index">{{ String(i + 1).padStart(2, '0') }}</span>
      <h3>{{ card.title }}</h3>
      <p>{{ card.body }}</p>
      <a :href="hrefs[i]" class="hr-textlink">{{ card.link }} <span aria-hidden="true">→</span></a>
    </article>
  </div>
</template>
