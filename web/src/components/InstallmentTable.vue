<script setup lang="ts">
import StatusBadge from './StatusBadge.vue'
import type { Installment } from '../services/loan-service'

defineProps<{
  installments: Installment[]
  payingId?: string | null
}>()

const emit = defineEmits<{
  pay: [id: string]
}>()

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR').format(new Date(value))
}
</script>

<template>
  <div class="table-frame">
    <table>
      <thead>
        <tr>
          <th>Parcela</th>
          <th>Vencimento</th>
          <th>Valor</th>
          <th>Status</th>
          <th class="table-action">Ação</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="installment in installments" :key="installment.id">
          <td>#{{ installment.installment_number }}</td>
          <td>{{ formatDate(installment.due_date) }}</td>
          <td>{{ formatCurrency(installment.amount) }}</td>
          <td><StatusBadge :status="installment.status" /></td>
          <td class="table-action">
            <button
              class="button button--compact"
              type="button"
              :disabled="installment.status === 'paid' || payingId === installment.id"
              @click="emit('pay', installment.id)"
            >
              {{ payingId === installment.id ? 'Pagando' : installment.status === 'paid' ? 'Pago' : 'Pagar' }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
