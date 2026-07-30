<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number
  }>(),
  {
    size: 38,
  },
)
</script>

<template>
  <svg
    class="loanflow-mark"
    data-cy="loanflow-logo"
    :width="size"
    :height="size"
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
  >
    <rect class="loanflow-mark__surface" x="1" y="1" width="38" height="38" rx="7" />
    <path class="loanflow-mark__route" d="M11.5 9.5v14.25A6.25 6.25 0 0 0 17.75 30H30.5" />
    <path class="loanflow-mark__route" d="M18 24h3.25a7.25 7.25 0 0 0 7.25-7.25V12" />
    <path class="loanflow-mark__route" d="m24.5 15.5 4-4 4 4" />
    <circle class="loanflow-mark__node" cx="11.5" cy="9.5" r="1.6" />
  </svg>
</template>

<style scoped>
.loanflow-mark {
  display: block;
  flex: 0 0 auto;
  overflow: visible;
  filter: drop-shadow(0 8px 18px rgba(59, 212, 160, 0.14));
}

.loanflow-mark__surface {
  fill: var(--color-accent);
}

.loanflow-mark__route {
  stroke: var(--color-accent-ink);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.loanflow-mark__node {
  fill: var(--color-accent-ink);
}
</style>
