<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUpRight } from '@lucide/vue'
import StatusBadge from './StatusBadge.vue'
import type { Loan } from '../services/loan-service'
import { formatCurrency, formatDate, shortId } from '../shared/formatters'

const props = defineProps<{
  loan: Loan
  admin?: boolean
}>()

const detailRoute = computed(() => ({
  name: props.admin ? 'admin-loan-review' : 'loan-details',
  params: { id: props.loan.id },
}))

const title = computed(() => props.loan.user_name ?? `Contrato ${shortId(props.loan.id)}`)
</script>

<template>
  <article class="loan-card">
    <div class="loan-card__top">
      <div>
        <span class="eyebrow">{{ formatDate(loan.created_at) }}</span>
        <h3>{{ title }}</h3>
      </div>
      <StatusBadge :status="loan.status" />
    </div>

    <dl class="loan-card__metrics">
      <div>
        <dt>Valor</dt>
        <dd class="figure">{{ formatCurrency(loan.amount) }}</dd>
      </div>
      <div>
        <dt>Parcela</dt>
        <dd class="figure">{{ formatCurrency(loan.installment_value) }}</dd>
      </div>
      <div>
        <dt>Prazo</dt>
        <dd class="figure">{{ loan.installments }}x</dd>
      </div>
    </dl>

    <RouterLink class="loan-card__link" :to="detailRoute">
      Ver detalhes
      <ArrowUpRight :size="17" aria-hidden="true" />
    </RouterLink>
  </article>
</template>

<style scoped>
.loan-card {
  min-width: 0;
  display: grid;
  gap: var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
  transition:
    background var(--transition-fast),
    border-color var(--transition-fast),
    transform var(--transition-fast);
}

.loan-card:hover {
  background: var(--color-surface-raised);
  border-color: var(--color-border-strong);
  transform: translateY(-2px);
}

.loan-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.loan-card__top > div {
  min-width: 0;
  display: grid;
  gap: var(--space-2);
}

.loan-card__top h3 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.loan-card__metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);
}

.loan-card__metrics > div {
  min-width: 0;
  display: grid;
  gap: var(--space-1);
}

.loan-card__metrics dd {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.loan-card__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--color-text-soft);
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-4);
  font-size: var(--font-size-sm);
  font-weight: 720;
}

.loan-card__link:hover {
  color: var(--color-accent);
}

@media (max-width: 480px) {
  .loan-card__top {
    align-items: stretch;
    flex-direction: column;
  }

  .loan-card__metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
