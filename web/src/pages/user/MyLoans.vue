<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppShell from '../../components/AppShell.vue'
import LoanCard from '../../components/LoanCard.vue'
import { getMyLoans, type Loan } from '../../services/loan-service'

const loans = ref<Loan[]>([])
const loading = ref(true)
const error = ref('')
const statusFilter = ref('all')

const filters = [
  { label: 'Todos', value: 'all' },
  { label: 'Revisão', value: 'pending_review' },
  { label: 'Aprovados', value: 'approved' },
  { label: 'Quitados', value: 'paid' },
  { label: 'Rejeitados', value: 'rejected' },
]

const filteredLoans = computed(() =>
  statusFilter.value === 'all' ? loans.value : loans.value.filter((loan) => loan.status === statusFilter.value),
)

async function loadLoans() {
  loading.value = true
  error.value = ''

  try {
    loans.value = await getMyLoans()
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível carregar empréstimos.'
  } finally {
    loading.value = false
  }
}

onMounted(loadLoans)
</script>

<template>
  <AppShell title="Meus empréstimos" subtitle="Veja cada proposta, decisão e situação de pagamento.">
    <div class="toolbar">
      <div class="segmented-control">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          :class="{ active: statusFilter === filter.value }"
          @click="statusFilter = filter.value"
        >
          {{ filter.label }}
        </button>
      </div>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>
    <div v-if="loading" class="empty-state">Carregando empréstimos...</div>
    <div v-else-if="filteredLoans.length" class="loan-grid">
      <LoanCard v-for="loan in filteredLoans" :key="loan.id" :loan="loan" />
    </div>
    <div v-else class="empty-state">Nenhum empréstimo encontrado para este filtro.</div>
  </AppShell>
</template>
