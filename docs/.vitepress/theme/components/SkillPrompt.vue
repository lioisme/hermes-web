<script setup lang="ts">
import CopyButton from './CopyButton.vue'

const prompt = `You are migrating an existing AI gateway to Hermes Router.

Read /skills/migrate-to-hermes-router.md and follow it exactly.
Rules:
- Treat the source as read-only. Never write to it.
- Never print credentials, keys, password hashes or connection strings.
- Produce a dry-run plan with counts, skipped rows, wallet totals and URL normalizations.
- Wait for approval before the write phase.
- Write idempotently; a rerun must not duplicate providers, models or routes.
- Verify with a real canary request, a usage row and a wallet delta before cutover.
- Keep a rollback path: the source stays running and read-only until the canary passes.`

const href = '/skills/migrate-to-hermes-router.md'
</script>

<template>
  <div class="hr-prompt">
    <div class="hr-prompt__bar">
      <span class="hr-prompt__label">agent prompt</span>
      <CopyButton :text="prompt" label="Copy the migration prompt" />
    </div>
    <pre tabindex="0"><code>{{ prompt }}</code></pre>
    <a class="hr-prompt__link" :href="href">Download the full skill (.md) <span aria-hidden="true">→</span></a>
  </div>
</template>

<style scoped>
.hr-prompt {
  margin: 20px 0;
  border: 1px solid var(--hr-line);
  border-radius: var(--hr-radius);
  background: var(--hr-paper-2);
  overflow: hidden;
}
.hr-prompt__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--hr-line);
}
.hr-prompt__label {
  font-family: var(--vp-font-family-mono);
  font-size: 0.625rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--hr-muted);
}
.hr-prompt pre {
  margin: 0;
  padding: 14px 16px;
  overflow-x: auto;
  background: transparent;
}
.hr-prompt code {
  font-family: var(--vp-font-family-mono);
  font-size: 0.75rem;
  line-height: 1.65;
  color: var(--hr-ink-2);
  white-space: pre-wrap;
}
.hr-prompt__link {
  display: inline-block;
  padding: 0 16px 14px;
  color: var(--hr-link);
  font-size: 0.8125rem;
  text-decoration: none;
}
.hr-prompt__link:hover {
  text-decoration: underline;
}
</style>
