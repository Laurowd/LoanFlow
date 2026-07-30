<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
    cards?: number
  }>(),
  {
    label: 'Carregando dados',
    cards: 3,
  },
)
</script>

<template>
  <section class="loading-state" aria-live="polite" aria-busy="true">
    <span class="sr-only">{{ label }}</span>
    <div v-for="index in cards" :key="index" class="loading-card" aria-hidden="true">
      <span class="loading-line loading-line--short" />
      <span class="loading-line loading-line--value" />
      <span class="loading-line" />
    </div>
  </section>
</template>

<style scoped>
.loading-state {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: var(--space-4);
}

.loading-card {
  min-height: 168px;
  display: grid;
  align-content: center;
  gap: var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
}

.loading-line {
  height: 12px;
  display: block;
  overflow: hidden;
  background: var(--color-surface-muted);
  border-radius: 2px;
}

.loading-line::after {
  width: 45%;
  height: 100%;
  display: block;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.08), transparent);
  content: '';
  animation: loading-sweep 1.35s infinite linear;
}

.loading-line--short {
  width: 42%;
}

.loading-line--value {
  width: 68%;
  height: 34px;
}

@keyframes loading-sweep {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(230%);
  }
}
</style>
