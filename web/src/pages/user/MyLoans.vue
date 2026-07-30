<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Plus, RefreshCw } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import LoanCard from '../../components/LoanCard.vue'
import { getMyLoans, type Loan } from '../../services/loan-service'

const loans = ref<Loan[]>([])
const loading = ref(true)
const error = ref('')
const statusFilter = ref('all')

const filters: Array<{ label: string; value: string; statuses?: Loan['status'][] }> = [
  { label: 'Todos', value: 'all' },
  { label: 'Em revisão', value: 'review', statuses: ['pending_review'] },
  { label: 'Aprovados', value: 'approved', statuses: ['auto_approved', 'approved', 'active'] },
  { label: 'Quitados', value: 'paid', statuses: ['paid'] },
  { label: 'Rejeitados', value: 'rejected', statuses: ['rejected'] },
]

const activeFilter = computed(
  () => filters.find((filter) => filter.value === statusFilter.value) ?? filters[0],
)
const filteredLoans = computed(() =>
  activeFilter.value.statuses
    ? loans.value.filter((loan) => activeFilter.value.statuses?.includes(loan.status))
    : loans.value,
)

async function loadLoans() {
  loading.value = true
  error.value = ''

  try {
    loans.value = await getMyLoans()
  } catch (requestError) {
    error.value =
      requestError instanceof Error
        ? requestError.message
        : 'Não foi possível carregar empréstimos.'
  } finally {
    loading.value = false
  }
}

onMounted(loadLoans)
</script>

<template>
  <AppShell
    title="Meus empréstimos"
    subtitle="Veja cada proposta, decisão e situação de pagamento."
  >
    <div class="toolbar">
      <div class="segmented-control" aria-label="Filtrar empréstimos">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          :class="{ active: statusFilter === filter.value }"
          :aria-pressed="statusFilter === filter.value"
          @click="statusFilter = filter.value"
        >
          {{ filter.label }}
          <span>{{
            filter.statuses
              ? loans.filter((loan) => filter.statuses?.includes(loan.status)).length
              : loans.length
          }}</span>
        </button>
      </div>
      <RouterLink class="button button--primary" :to="{ name: 'loan-simulation' }">
        <Plus :size="17" aria-hidden="true" />
        Nova simulação
      </RouterLink>
    </div>

    <EmptyState
      v-if="error"
      title="Não foi possível carregar seus empréstimos"
      :description="error"
      tone="error"
    >
      <button class="button button--quiet" type="button" @click="loadLoans">
        <RefreshCw :size="16" aria-hidden="true" />
        Tentar novamente
      </button>
    </EmptyState>
    <LoadingSkeleton v-else-if="loading" label="Carregando empréstimos" :cards="4" />
    <div v-else-if="filteredLoans.length" class="loan-grid">
      <LoanCard v-for="loan in filteredLoans" :key="loan.id" :loan="loan" />
    </div>
    <EmptyState
      v-else
      title="Nenhum empréstimo neste filtro"
      description="Escolha outro status ou faça uma nova simulação para iniciar uma solicitação."
    />
  </AppShell>
</template>

<style scoped>
.segmented-control button {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.segmented-control button span {
  min-width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  color: inherit;
  background: rgba(255, 255, 255, 0.07);
  border-radius: 999px;
  font-size: 0.65rem;
}

.segmented-control button.active span {
  background: rgba(6, 24, 16, 0.13);
}
</style>
