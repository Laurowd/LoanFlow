<script setup lang="ts">
import { FileSearch } from '@lucide/vue'
import { computed, type Component } from 'vue'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    icon?: Component
    tone?: 'default' | 'error'
  }>(),
  {
    tone: 'default',
  },
)

const resolvedIcon = computed(() => props.icon ?? FileSearch)
</script>

<template>
  <section
    class="empty-state"
    :class="`empty-state--${tone}`"
    :role="tone === 'error' ? 'alert' : undefined"
  >
    <span class="empty-state__icon"
      ><component :is="resolvedIcon" :size="22" aria-hidden="true"
    /></span>
    <div>
      <h2>{{ title }}</h2>
      <p v-if="description">{{ description }}</p>
    </div>
    <div v-if="$slots.default" class="empty-state__action"><slot /></div>
  </section>
</template>

<style scoped>
.empty-state {
  min-height: 220px;
  display: grid;
  place-items: center;
  align-content: center;
  gap: var(--space-4);
  color: var(--color-text-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
  padding: var(--space-7) var(--space-5);
  text-align: center;
}

.empty-state--error {
  border-color: color-mix(in srgb, var(--color-danger) 50%, var(--color-border));
}

.empty-state__icon {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
}

.empty-state--error .empty-state__icon {
  color: var(--color-danger);
  background: var(--color-danger-soft);
  border-color: var(--color-danger-border);
}

.empty-state div {
  display: grid;
  gap: var(--space-2);
}

.empty-state h2 {
  font-size: var(--font-size-lg);
}

.empty-state p {
  max-width: 52ch;
}

.empty-state__action {
  display: flex;
  justify-content: center;
}
</style>
