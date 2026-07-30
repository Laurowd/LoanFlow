<script setup lang="ts">
import StatusBadge from './StatusBadge.vue'
import type { Installment } from '../services/loan-service'
import { formatCurrency, formatDate } from '../shared/formatters'
import { CreditCard } from '@lucide/vue'

defineProps<{
  installments: Installment[]
  payingId?: string | null
  allowPayment?: boolean
}>()

const emit = defineEmits<{
  pay: [id: string]
}>()
</script>

<template>
  <div class="table-frame">
    <table class="responsive-table">
      <thead>
        <tr>
          <th>Parcela</th>
          <th>Vencimento</th>
          <th>Valor</th>
          <th>Status</th>
          <th v-if="allowPayment" class="table-action">Ação</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="installment in installments" :key="installment.id">
          <td data-label="Parcela">
            <span class="parcela-cell">
              <span
                class="route-node"
                :class="`route-node--${installment.status}`"
                aria-hidden="true"
              ></span>
              <span class="figure">#{{ installment.installment_number }}</span>
            </span>
          </td>
          <td data-label="Vencimento">{{ formatDate(installment.due_date) }}</td>
          <td data-label="Valor">
            <span class="figure">{{ formatCurrency(installment.amount) }}</span>
          </td>
          <td data-label="Status"><StatusBadge :status="installment.status" /></td>
          <td v-if="allowPayment" class="table-action" data-label="Ação">
            <button
              class="button button--compact"
              type="button"
              :disabled="installment.status === 'paid' || payingId === installment.id"
              :aria-label="`Pagar parcela ${installment.installment_number}`"
              @click="emit('pay', installment.id)"
            >
              <CreditCard v-if="installment.status !== 'paid'" :size="15" aria-hidden="true" />
              {{
                payingId === installment.id
                  ? 'Pagando'
                  : installment.status === 'paid'
                    ? 'Pago'
                    : 'Pagar'
              }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
td:first-child {
  color: var(--color-text);
  font-weight: 720;
}

.parcela-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.route-node {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  background: transparent;
  border: 2px solid var(--color-text-faint);
  border-radius: 50%;
}

.route-node--paid {
  background: var(--color-accent);
  border-color: var(--color-accent);
}

.route-node--overdue {
  background: var(--color-danger);
  border-color: var(--color-danger);
}

@media (max-width: 767px) {
  .table-frame {
    overflow: visible;
    background: transparent;
    border: 0;
  }
}
</style>
