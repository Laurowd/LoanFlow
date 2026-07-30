<script setup lang="ts">
import { computed } from 'vue'
import { getStatusLabel, getStatusTone } from '../shared/status'

const props = defineProps<{
  status: string
}>()

const label = computed(() => getStatusLabel(props.status))
const tone = computed(() => getStatusTone(props.status))
</script>

<template>
  <span class="status-badge" :class="`status-badge--${tone}`">
    <span aria-hidden="true" />
    {{ label }}
  </span>
</template>

<style scoped>
.status-badge {
  width: fit-content;
  min-height: 27px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  color: var(--color-text-soft);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border-strong);
  border-radius: 999px;
  padding: 0.24rem 0.62rem;
  font-size: 0.7rem;
  font-weight: 760;
  line-height: 1.2;
  white-space: nowrap;
}

.status-badge > span {
  width: 6px;
  height: 6px;
  background: currentColor;
  border-radius: 50%;
}

.status-badge--info {
  color: #bad8fb;
  background: var(--color-info-soft);
  border-color: var(--color-info-border);
}

.status-badge--warning {
  color: #f5d797;
  background: var(--color-warning-soft);
  border-color: var(--color-warning-border);
}

.status-badge--success {
  color: #bfeacb;
  background: var(--color-success-soft);
  border-color: var(--color-success-border);
}

.status-badge--danger {
  color: #f8b9b2;
  background: var(--color-danger-soft);
  border-color: var(--color-danger-border);
}
</style>
