<script setup lang="ts">
import { withBase } from 'vitepress'

defineProps<{ clients: string[]; providers: string[]; caption: string }>()

const clientY = [56, 140, 224, 308]
const providerY = [56, 120, 184, 248, 312, 376]
</script>

<template>
  <figure class="hr-diagram">
    <svg viewBox="0 0 560 440" role="img" :aria-label="caption" class="hr-diagram__svg">
      <defs>
        <marker id="hr-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 L8 4 L0 8 z" fill="var(--hr-line-strong)" />
        </marker>
        <marker id="hr-arrow-brand" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 L8 4 L0 8 z" fill="var(--hr-brand)" />
        </marker>
      </defs>

      <g class="hr-diagram__clients">
        <g v-for="(name, i) in clients" :key="name">
          <rect x="8" :y="clientY[i]" width="132" height="42" rx="8" />
          <circle cx="26" :cy="clientY[i] + 21" r="3.5" class="hr-diagram__dot" />
          <text x="40" :y="clientY[i] + 25">{{ name }}</text>
        </g>
      </g>

      <g class="hr-diagram__links" fill="none">
        <path v-for="(_, i) in clients" :key="'c' + i" :d="`M140 ${clientY[i] + 21} C 190 ${clientY[i] + 21}, 196 220, 236 220`" />
        <path v-for="(_, i) in providers" :key="'p' + i" :d="`M324 220 C 364 220, 370 ${providerY[i] + 21}, 412 ${providerY[i] + 21}`" marker-end="url(#hr-arrow)" />
        <path class="hr-diagram__flow" d="M140 161 C 190 161, 196 220, 236 220" />
        <path class="hr-diagram__flow" d="M324 220 C 364 220, 370 269, 412 269" marker-end="url(#hr-arrow-brand)" />
      </g>

      <g class="hr-diagram__providers">
        <g v-for="(name, i) in providers" :key="name">
          <rect x="412" :y="providerY[i]" width="140" height="42" rx="8" />
          <text x="428" :y="providerY[i] + 25">{{ name }}</text>
        </g>
      </g>

      <image :href="withBase('/icon.svg')" x="240" y="176" width="88" height="88" class="hr-diagram__mark" />
      <text x="284" y="292" text-anchor="middle" class="hr-diagram__label">invoker</text>
      <text x="284" y="310" text-anchor="middle" class="hr-diagram__sub">one path</text>
    </svg>

    <div class="hr-diagram__mobile" aria-hidden="true">
      <ul class="hr-diagram__col">
        <li v-for="client in clients" :key="client">{{ client }}</li>
      </ul>
      <div class="hr-diagram__mid">
        <img :src="withBase('/icon.svg')" alt="" width="44" height="44" />
        <span>invoker</span>
      </div>
      <ul class="hr-diagram__col">
        <li v-for="provider in providers" :key="provider">{{ provider }}</li>
      </ul>
    </div>
    <figcaption>{{ caption }}</figcaption>
  </figure>
</template>
