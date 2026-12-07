<script setup lang="ts">
defineProps<{ name: string }>()

const paths: Record<string, string> = {
  binary: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 5h.01M14 8h.01M10 12h.01M14 12h.01M10 16h4',
  proxy: 'M4 7h13m0 0-3-3m3 3-3 3M20 17H7m0 0 3-3m-3 3 3 3',
  billing: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h11A2.5 2.5 0 0 1 19 7.5V9H5.5A2.5 2.5 0 0 0 3 11.5v6A2.5 2.5 0 0 0 5.5 20h13a2.5 2.5 0 0 0 2.5-2.5V9M3 11.5A2.5 2.5 0 0 1 5.5 9H21v3H17a2 2 0 1 0 0 4h4',
  routing: 'M5 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm14 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0-8a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 8h5a3 3 0 0 1 3 3v3a3 3 0 0 0 3 3h-1M7 10h3a3 3 0 0 0 3-3V6a3 3 0 0 1 3-3',
  console: 'M3 5h18v14H3V5Zm0 4h18M7 13h4m-4 3h8',
  platforms: 'M3 5h12v8H3V5Zm-2 11h16M9 13v3M18 9h3v11h-7V9h4Zm-1 3h2',
  credentials: 'M14 7a4 4 0 1 1-3.6 5.7L4 19.1V21h2.9l6.4-6.4A4 4 0 0 0 14 7Zm1.5 2.5h.01',
  drivers: 'M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0V7Zm5 9v5',
  performance: 'M4.5 19a9 9 0 1 1 15 0M12 13l4-4M12 13h.01',
}

const fallback = 'M4 12h16M12 4v16'
</script>

<template>
  <svg class="hr-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name] || fallback" />
  </svg>
</template>
