<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ChevronDown, Plus, RefreshCw } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import LoanCard from '../../components/LoanCard.vue'
import { getMyLoans, type Loan } from '../../services/loan-service'

const loans = ref<Loan[]>([])
const nextCursor = ref<string | null>(null)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')
const pageError = ref('')
const statusFilter = ref('all')
const pageSize = 25
const seenCursors = new Set<string>()
let requestGeneration = 0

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

function uniqueLoans(loanList: Loan[], knownIds = new Set<string>()) {
  return loanList.filter((loan) => {
    if (knownIds.has(loan.id)) {
      return false
    }

    knownIds.add(loan.id)
    return true
  })
}

function assertUnseenCursor(currentCursor: string, candidateCursor: string | null) {
  if (candidateCursor && (candidateCursor === currentCursor || seenCursors.has(candidateCursor))) {
    throw new Error('A paginação de empréstimos retornou um cursor já utilizado.')
  }
}

async function loadLoans() {
  const generation = ++requestGeneration
  loading.value = true
  loadingMore.value = false
  error.value = ''
  pageError.value = ''
  nextCursor.value = null
  seenCursors.clear()

  try {
    const page = await getMyLoans({ limit: pageSize })

    if (generation !== requestGeneration) {
      return
    }

    loans.value = uniqueLoans(page.loans)
    nextCursor.value = page.nextCursor
  } catch (requestError) {
    if (generation !== requestGeneration) {
      return
    }

    error.value =
      requestError instanceof Error
        ? requestError.message
        : 'Não foi possível carregar empréstimos.'
  } finally {
    if (generation === requestGeneration) {
      loading.value = false
    }
  }
}

async function loadMore() {
  if (!nextCursor.value || loading.value || loadingMore.value) {
    return
  }

  const generation = requestGeneration
  const currentCursor = nextCursor.value
  loadingMore.value = true
  pageError.value = ''

  try {
    const page = await getMyLoans({ cursor: currentCursor, limit: pageSize })

    if (generation !== requestGeneration) {
      return
    }

    assertUnseenCursor(currentCursor, page.nextCursor)
    seenCursors.add(currentCursor)
    const knownIds = new Set(loans.value.map((loan) => loan.id))
    loans.value.push(...uniqueLoans(page.loans, knownIds))
    nextCursor.value = page.nextCursor
  } catch (requestError) {
    if (generation !== requestGeneration) {
      return
    }

    pageError.value =
      requestError instanceof Error
        ? requestError.message
        : 'Não foi possível carregar mais empréstimos.'
  } finally {
    if (generation === requestGeneration) {
      loadingMore.value = false
    }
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
    <template v-else>
      <div v-if="filteredLoans.length" class="loan-grid">
        <LoanCard v-for="loan in filteredLoans" :key="loan.id" :loan="loan" />
      </div>
      <EmptyState
        v-else
        title="Nenhum empréstimo neste filtro"
        description="Escolha outro status, carregue mais resultados ou faça uma nova simulação."
      />

      <p v-if="pageError" class="form-error pagination-feedback" role="alert">
        {{ pageError }}
      </p>
      <div v-if="nextCursor" class="pagination-actions">
        <button
          class="button button--quiet"
          type="button"
          :disabled="loadingMore"
          @click="loadMore"
        >
          <RefreshCw v-if="loadingMore" class="spin" :size="16" aria-hidden="true" />
          <ChevronDown v-else :size="16" aria-hidden="true" />
          {{ loadingMore ? 'Carregando…' : 'Carregar mais empréstimos' }}
        </button>
        <small>{{ loans.length }} empréstimos carregados</small>
      </div>
    </template>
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

.pagination-actions {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  padding-block: var(--space-3);
}

.pagination-actions small {
  color: var(--color-text-muted);
}

.pagination-feedback {
  margin-top: var(--space-4);
}

.spin {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
