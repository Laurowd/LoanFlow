<script setup lang="ts">
import { ArrowRight, ChevronDown, RefreshCw, Search, TriangleAlert } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { getAdminLoans, type Loan } from '../../services/loan-service'
import { formatCurrency, formatDate, formatPercent } from '../../shared/formatters'

const loans = ref<Loan[]>([])
const nextCursor = ref<string | null>(null)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')
const pageError = ref('')
const statusFilter = ref<Loan['status'] | ''>('')
const searchQuery = ref('')
const priorityOnly = ref(false)
const pageSize = 25
const seenCursors = new Set<string>()
let requestGeneration = 0

const filters: Array<{ label: string; value: Loan['status'] | '' }> = [
  { label: 'Todos', value: '' },
  { label: 'Em revisão', value: 'pending_review' },
  { label: 'Autoaprovados', value: 'auto_approved' },
  { label: 'Aprovados', value: 'approved' },
  { label: 'Ativos', value: 'active' },
  { label: 'Rejeitados', value: 'rejected' },
  { label: 'Quitados', value: 'paid' },
]

const activeFilter = computed(
  () => filters.find((filter) => filter.value === statusFilter.value) ?? filters[0],
)
const loadedProposalScope = computed(() =>
  loans.value.length === 1
    ? '1 proposta já carregada'
    : `${loans.value.length} propostas já carregadas`,
)

function isPriority(loan: Loan) {
  const score = Number(loan.user_credit_score ?? 0)
  const income = Number(loan.user_monthly_income ?? 0)
  const commitment = income > 0 ? Number(loan.installment_value) / income : 0
  return loan.status === 'pending_review' && (score < 650 || commitment > 0.3)
}

const filteredLoans = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase('pt-BR')

  return loans.value.filter((loan) => {
    const matchesStatus = !statusFilter.value || loan.status === statusFilter.value
    const matchesPriority = !priorityOnly.value || isPriority(loan)
    const matchesSearch =
      !query ||
      [loan.user_name, loan.user_email, loan.user_cpf, loan.id].some((value) =>
        value?.toLocaleLowerCase('pt-BR').includes(query),
      )

    return matchesStatus && matchesPriority && matchesSearch
  })
})

function commitmentLabel(loan: Loan) {
  const income = Number(loan.user_monthly_income ?? 0)
  return income > 0 ? formatPercent(Number(loan.installment_value) / income, true) : '—'
}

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
    throw new Error('A paginação de propostas retornou um cursor já utilizado.')
  }
}

async function loadLoans() {
  const generation = ++requestGeneration
  const requestedStatus = statusFilter.value || undefined
  loading.value = true
  loadingMore.value = false
  error.value = ''
  pageError.value = ''
  nextCursor.value = null
  seenCursors.clear()

  try {
    const page = await getAdminLoans({
      limit: pageSize,
      ...(requestedStatus ? { status: requestedStatus } : {}),
    })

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
      requestError instanceof Error ? requestError.message : 'Não foi possível carregar a fila.'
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
  const requestedStatus = statusFilter.value || undefined
  loadingMore.value = true
  pageError.value = ''

  try {
    const page = await getAdminLoans({
      cursor: currentCursor,
      limit: pageSize,
      ...(requestedStatus ? { status: requestedStatus } : {}),
    })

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
        : 'Não foi possível carregar mais propostas.'
  } finally {
    if (generation === requestGeneration) {
      loadingMore.value = false
    }
  }
}

function selectStatusFilter(status: Loan['status'] | '') {
  if (statusFilter.value === status) {
    return
  }

  statusFilter.value = status
  void loadLoans()
}

onMounted(loadLoans)
</script>

<template>
  <AppShell
    title="Fila de propostas"
    subtitle="Compare capacidade de pagamento, score e valor solicitado antes de registrar uma decisão."
    section="admin"
  >
    <section class="queue-controls" aria-label="Controles da fila">
      <div class="search-field">
        <Search :size="17" aria-hidden="true" />
        <label class="sr-only" for="proposal-search">Buscar cliente ou proposta</label>
        <input
          id="proposal-search"
          v-model="searchQuery"
          type="search"
          placeholder="Buscar cliente, e-mail, CPF ou ID"
        />
      </div>

      <button
        class="priority-filter"
        :class="{ 'priority-filter--active': priorityOnly }"
        type="button"
        :aria-pressed="priorityOnly"
        @click="priorityOnly = !priorityOnly"
      >
        <TriangleAlert :size="16" aria-hidden="true" />
        Somente prioridade
      </button>
    </section>

    <div class="toolbar">
      <div class="segmented-control" aria-label="Filtrar propostas por status">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          :class="{ active: statusFilter === filter.value }"
          :aria-pressed="statusFilter === filter.value"
          @click="selectStatusFilter(filter.value)"
        >
          {{ filter.label }}
        </button>
      </div>
      <span v-if="!loading && !error" class="result-count">
        {{ filteredLoans.length }} de {{ loans.length }} carregadas · {{ activeFilter.label }}
      </span>
    </div>

    <p v-if="!loading && !error" class="filter-scope" role="status">
      Busca e prioridade consideram somente {{ loadedProposalScope }} para esta seleção. O status é
      consultado diretamente no servidor.
    </p>

    <EmptyState
      v-if="error"
      title="Não foi possível carregar a fila"
      :description="error"
      tone="error"
    >
      <button class="button button--quiet" type="button" @click="loadLoans">
        <RefreshCw :size="16" aria-hidden="true" />
        Tentar novamente
      </button>
    </EmptyState>
    <LoadingSkeleton v-else-if="loading" label="Carregando propostas" :cards="4" />

    <template v-else>
      <div v-if="filteredLoans.length" class="table-frame">
        <table class="responsive-table proposal-table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Solicitado</th>
              <th>Score</th>
              <th>Renda</th>
              <th>Comprometimento</th>
              <th>Status</th>
              <th>Criado em</th>
              <th class="table-action">Ação</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="loan in filteredLoans"
              :key="loan.id"
              :class="{ 'proposal-row--priority': isPriority(loan) }"
            >
              <td data-label="Cliente">
                <strong>{{ loan.user_name ?? 'Cliente' }}</strong>
                <small>{{ loan.user_email }}</small>
              </td>
              <td data-label="Solicitado">
                <strong class="figure">{{ formatCurrency(loan.amount) }}</strong>
              </td>
              <td data-label="Score">
                <span class="figure">{{ loan.user_credit_score ?? '—' }}</span>
              </td>
              <td data-label="Renda">
                <span class="figure">{{
                  loan.user_monthly_income ? formatCurrency(loan.user_monthly_income) : '—'
                }}</span>
              </td>
              <td data-label="Comprometimento">
                <span class="figure" :class="{ 'risk-value': isPriority(loan) }">{{
                  commitmentLabel(loan)
                }}</span>
              </td>
              <td data-label="Status"><StatusBadge :status="loan.status" /></td>
              <td data-label="Criado em">{{ formatDate(loan.created_at) }}</td>
              <td class="table-action" data-label="Ação">
                <RouterLink
                  class="review-link"
                  :to="{ name: 'admin-loan-review', params: { id: loan.id } }"
                >
                  {{ loan.status === 'pending_review' ? 'Revisar' : 'Ver análise' }}
                  <ArrowRight :size="15" aria-hidden="true" />
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <EmptyState
        v-else
        title="Nenhuma proposta encontrada"
        description="Ajuste a busca ou a prioridade e, se houver mais páginas, carregue outros resultados deste status."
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
          {{ loadingMore ? 'Carregando…' : 'Carregar mais propostas' }}
        </button>
        <small>{{ loadedProposalScope }} nesta seleção.</small>
      </div>
    </template>
  </AppShell>
</template>

<style scoped>
.queue-controls {
  display: grid;
  grid-template-columns: minmax(280px, 1fr) auto;
  gap: var(--space-3);
}

.search-field {
  position: relative;
}

.search-field svg {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: var(--space-3);
  color: var(--color-text-muted);
  transform: translateY(-50%);
}

.search-field input {
  padding-left: 2.5rem;
}

.priority-filter {
  min-height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding-inline: var(--space-4);
  font-size: var(--font-size-sm);
  font-weight: 700;
  cursor: pointer;
}

.priority-filter--active {
  color: var(--color-warning);
  background: var(--color-warning-soft);
  border-color: var(--color-warning-border);
}

.result-count {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.filter-scope {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.proposal-table {
  min-width: 1120px;
}

.proposal-row--priority {
  box-shadow: inset 3px 0 var(--color-warning);
}

.risk-value {
  color: var(--color-warning);
  font-weight: 750;
}

.review-link {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  color: var(--color-accent);
  font-size: var(--font-size-xs);
  font-weight: 750;
  white-space: nowrap;
}

.review-link:hover {
  color: var(--color-accent-hover);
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

@media (max-width: 767px) {
  .queue-controls {
    grid-template-columns: 1fr;
  }

  .proposal-table {
    min-width: 0;
  }

  .proposal-row--priority {
    box-shadow: inset 3px 0 var(--color-warning);
  }
}
</style>
