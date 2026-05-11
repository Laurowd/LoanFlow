<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import StatusBadge from './StatusBadge.vue'
import type { Loan } from '../services/loan-service'

const props = defineProps<{
  loan: Loan
  admin?: boolean
}>()

const detailRoute = computed(() => ({
  name: props.admin ? 'admin-loan-review' : 'loan-details',
  params: { id: props.loan.id },
}))

const title = computed(() => props.loan.user_name ?? `Contrato ${props.loan.id.slice(0, 8)}`)

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR').format(new Date(value))
}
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
        <dd>{{ formatCurrency(loan.amount) }}</dd>
      </div>
      <div>
        <dt>Parcela</dt>
        <dd>{{ formatCurrency(loan.installment_value) }}</dd>
      </div>
      <div>
        <dt>Prazo</dt>
        <dd>{{ loan.installments }}x</dd>
      </div>
    </dl>

    <RouterLink class="button button--ghost" :to="detailRoute">Ver detalhes</RouterLink>
  </article>
</template>
