<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  subtitle?: string
}>()
</script>

<template>
  <header class="page-header">
    <div class="page-header__copy">
      <span class="eyebrow">{{ eyebrow }}</span>
      <h1>{{ title }}</h1>
      <p v-if="subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-5);
  padding-block: var(--space-2) var(--space-6);
  border-bottom: 1px solid var(--color-border);
}

.page-header__copy {
  display: grid;
  gap: var(--space-2);
}

.page-header h1 {
  max-width: 18ch;
}

.page-header p {
  max-width: 66ch;
}

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
}

@media (max-width: 767px) {
  .page-header {
    align-items: stretch;
    flex-direction: column;
    padding-bottom: var(--space-5);
  }

  .page-header__actions,
  .page-header__actions :deep(.button) {
    width: 100%;
  }
}
</style>
