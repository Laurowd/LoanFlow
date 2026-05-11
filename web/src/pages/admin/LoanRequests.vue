<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { getAdminLoans, type Loan } from '../../services/loan-service'

const loans = ref<Loan[]>([])
const loading = ref(true)
const error = ref('')
const statusFilter = ref('')

const filters = [
  { label: 'Todos', value: '' },
  { label: 'Pendentes', value: 'pending_review' },
  { label: 'Aprovados', value: 'approved' },
  { label: 'Rejeitados', value: 'rejected' },
  { label: 'Quitados', value: 'paid' },
]

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR').format(new Date(value))
}

async function loadLoans() {
  loading.value = true
  error.value = ''

  try {
    loans.value = await getAdminLoans(statusFilter.value || undefined)
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível carregar a fila.'
  } finally {
    loading.value = false
  }
}

onMounted(loadLoans)
</script>

<template>
  <AppShell title="Fila de propostas" subtitle="Compare renda, score e valor solicitado antes da decisão." section="admin">
    <div class="toolbar">
      <div class="segmented-control">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          :class="{ active: statusFilter === filter.value }"
          @click="statusFilter = filter.value; loadLoans()"
        >
          {{ filter.label }}
        </button>
      </div>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>
    <div v-if="loading" class="empty-state">Carregando propostas...</div>

    <div v-else-if="loans.length" class="table-frame">
      <table>
        <thead>
          <tr>
            <th>Cliente</th>
            <th>Valor</th>
            <th>Score</th>
            <th>Renda</th>
            <th>Status</th>
            <th>Criado em</th>
            <th class="table-action">Ação</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="loan in loans" :key="loan.id">
            <td>
              <strong>{{ loan.user_name ?? 'Cliente' }}</strong>
              <small>{{ loan.user_email }}</small>
            </td>
            <td>{{ formatCurrency(loan.amount) }}</td>
            <td>{{ loan.user_credit_score ?? '-' }}</td>
            <td>{{ loan.user_monthly_income ? formatCurrency(loan.user_monthly_income) : '-' }}</td>
            <td><StatusBadge :status="loan.status" /></td>
            <td>{{ formatDate(loan.created_at) }}</td>
            <td class="table-action">
              <RouterLink class="button button--compact" :to="{ name: 'admin-loan-review', params: { id: loan.id } }">
                Revisar
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else class="empty-state">Nenhuma proposta encontrada para este filtro.</div>
  </AppShell>
</template>
