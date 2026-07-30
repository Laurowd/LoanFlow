<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(
  defineProps<{
    label: string
    value: string | number
    description?: string
    icon?: Component
    tone?: 'default' | 'accent' | 'warning' | 'danger'
    featured?: boolean
  }>(),
  {
    tone: 'default',
    featured: false,
  },
)
</script>

<template>
  <article
    class="metric-card"
    :class="[`metric-card--${tone}`, { 'metric-card--featured': featured }]"
  >
    <div class="metric-card__heading">
      <span>{{ label }}</span>
      <component :is="icon" v-if="icon" :size="18" aria-hidden="true" />
    </div>
    <strong>{{ value }}</strong>
    <p v-if="description">{{ description }}</p>
    <div v-if="$slots.default" class="metric-card__action"><slot /></div>
  </article>
</template>

<style scoped>
.metric-card {
  min-height: 168px;
  display: grid;
  align-content: space-between;
  gap: var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
}

.metric-card--featured {
  background:
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--color-accent) 12%, transparent),
      transparent 62%
    ),
    var(--color-surface-raised);
  border-color: var(--color-border-strong);
}

.metric-card__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 750;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.metric-card strong {
  color: var(--color-text);
  font-family: var(--font-display);
  font-size: clamp(2rem, 3vw, 3.25rem);
  font-weight: 620;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.045em;
  line-height: 0.95;
}

.metric-card--warning strong,
.metric-card--warning .metric-card__heading {
  color: var(--color-warning);
}

.metric-card--danger strong,
.metric-card--danger .metric-card__heading {
  color: var(--color-danger);
}

.metric-card--accent .metric-card__heading {
  color: var(--color-accent);
}

.metric-card p {
  font-size: var(--font-size-sm);
}

.metric-card__action {
  margin-top: var(--space-1);
}
</style>
