<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  CircleDollarSign,
  Clock3,
  FileText,
  RefreshCw,
  TriangleAlert,
} from '@lucide/vue'
import AppShell from '../../components/AppShell.vue'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import LoanCard from '../../components/LoanCard.vue'
import MetricCard from '../../components/MetricCard.vue'
import {
  getLoan,
  getMyLoans,
  type Installment,
  type Loan,
  type LoanDetails,
} from '../../services/loan-service'
import { formatCurrency, formatDate } from '../../shared/formatters'
import { isApprovedLoan, isOpenLoan } from '../../shared/status'
import { useAuthStore } from '../../stores/auth-store'

const auth = useAuthStore()
const loans = ref<Loan[]>([])
const nextInstallment = ref<Installment | null>(null)
const installmentLoadState = ref<'complete' | 'partial' | 'unavailable'>('complete')
const historyTruncated = ref(false)
const loading = ref(true)
const error = ref('')

const automaticAnalysisCeiling = 5000
const dashboardLoanLimit = 20
const detailRequestConcurrency = 4
const openLoans = computed(() => loans.value.filter((loan) => isOpenLoan(loan.status)))
const approvedLoans = computed(() => loans.value.filter((loan) => isApprovedLoan(loan.status)))
const recentLoans = computed(() => loans.value.slice(0, 3))
const openLoanCount = computed(() => openLoans.value.length)
const openLoanDescription = computed(() =>
  historyTruncated.value
    ? `Encontrados entre os ${dashboardLoanLimit} empréstimos mais recentes; o total pode ser maior.`
    : 'Propostas em revisão ou contratos ainda não quitados.',
)
const firstName = computed(() => auth.user?.name?.trim().split(/\s+/)[0] ?? 'cliente')
const nextInstallmentValue = computed(() => {
  if (nextInstallment.value) {
    return formatCurrency(nextInstallment.value.amount)
  }

  return installmentLoadState.value === 'complete' ? '—' : 'Indisponível'
})
const nextInstallmentDescription = computed(() => {
  if (nextInstallment.value) {
    if (installmentLoadState.value === 'partial' || historyTruncated.value) {
      return `Menor vencimento encontrado nos contratos consultados: ${formatDate(nextInstallment.value.due_date)}.`
    }

    return `Vencimento em ${formatDate(nextInstallment.value.due_date)}.`
  }

  if (installmentLoadState.value === 'unavailable') {
    return 'Não foi possível consultar as parcelas dos contratos aprovados.'
  }

  if (installmentLoadState.value === 'partial') {
    return 'Alguns contratos não puderam ser consultados.'
  }

  if (historyTruncated.value) {
    return `Nenhuma parcela pendente encontrada entre os ${dashboardLoanLimit} empréstimos mais recentes.`
  }

  return 'Nenhuma parcela pendente no momento.'
})
const installmentWarning = computed(() => {
  if (installmentLoadState.value === 'unavailable') {
    return historyTruncated.value
      ? 'As parcelas da amostra recente estão temporariamente indisponíveis e outros empréstimos ficaram fora desta consulta. Consulte seus contratos ou tente atualizar o painel.'
      : 'As próximas parcelas estão temporariamente indisponíveis. Consulte seus contratos ou tente atualizar o painel.'
  }

  if (installmentLoadState.value === 'partial') {
    return historyTruncated.value
      ? 'A próxima parcela usa dados parciais: alguns contratos falharam e o painel limita a consulta aos empréstimos recentes.'
      : 'A próxima parcela foi calculada com dados parciais porque alguns contratos não puderam ser consultados.'
  }

  if (historyTruncated.value) {
    return `Indicadores e próxima parcela consideram os ${dashboardLoanLimit} empréstimos mais recentes. Consulte “Meus empréstimos” para carregar o restante.`
  }

  return ''
})

async function loadLoanDetailsInBatches(loanList: Loan[]) {
  const results: PromiseSettledResult<LoanDetails>[] = []

  for (let index = 0; index < loanList.length; index += detailRequestConcurrency) {
    const batch = loanList
      .slice(index, index + detailRequestConcurrency)
      .map((loan) => getLoan(loan.id))
    results.push(...(await Promise.allSettled(batch)))
  }

  return results
}

async function loadNextInstallment() {
  nextInstallment.value = null
  installmentLoadState.value = 'complete'

  const results = await loadLoanDetailsInBatches(approvedLoans.value)
  const failedRequests = results.filter((result) => result.status === 'rejected').length
  const installments = results.flatMap((result) =>
    result.status === 'fulfilled' ? result.value.installments : [],
  )

  if (failedRequests > 0) {
    installmentLoadState.value = failedRequests === results.length ? 'unavailable' : 'partial'
  }

  nextInstallment.value =
    installments
      .filter((installment) => ['pending', 'overdue'].includes(installment.status))
      .sort(
        (first, second) => new Date(first.due_date).getTime() - new Date(second.due_date).getTime(),
      )[0] ?? null
}

async function loadDashboard() {
  loading.value = true
  error.value = ''
  historyTruncated.value = false

  try {
    await auth.refreshProfile()
    const page = await getMyLoans({ limit: dashboardLoanLimit })
    loans.value = page.loans
    historyTruncated.value = page.nextCursor !== null
    await loadNextInstallment()
  } catch (requestError) {
    error.value =
      requestError instanceof Error ? requestError.message : 'Não foi possível carregar o painel.'
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <AppShell
    :title="`Olá, ${firstName}`"
    subtitle="Uma visão direta das suas solicitações, contratos e próximos compromissos."
  >
    <div v-if="!loading && !error" class="dashboard-grid">
      <MetricCard
        label="Teto da análise automática"
        :value="formatCurrency(automaticAnalysisCeiling)"
        description="O valor é um dos critérios; score e comprometimento da renda também entram na decisão."
        :icon="CircleDollarSign"
        tone="accent"
        featured
      >
        <RouterLink class="button button--primary" :to="{ name: 'loan-simulation' }">
          Simular empréstimo
          <ArrowRight :size="17" aria-hidden="true" />
        </RouterLink>
      </MetricCard>

      <MetricCard
        label="Em andamento"
        :value="openLoanCount"
        :description="openLoanDescription"
        :icon="FileText"
      />

      <MetricCard
        label="Próxima parcela"
        :value="nextInstallmentValue"
        :description="nextInstallmentDescription"
        :icon="Clock3"
      />
    </div>

    <p
      v-if="!loading && !error && installmentWarning"
      class="form-error dashboard-warning"
      role="alert"
    >
      <TriangleAlert :size="18" aria-hidden="true" />
      {{ installmentWarning }}
    </p>

    <section v-if="!loading && !error" class="section-heading">
      <div>
        <span class="eyebrow">Histórico</span>
        <h2>Empréstimos recentes</h2>
      </div>
      <RouterLink class="button button--quiet" :to="{ name: 'my-loans' }">
        Ver todos
        <ArrowRight :size="16" aria-hidden="true" />
      </RouterLink>
    </section>

    <EmptyState
      v-if="error"
      title="Não foi possível carregar o painel"
      :description="error"
      tone="error"
    >
      <button class="button button--quiet" type="button" @click="loadDashboard">
        <RefreshCw :size="16" aria-hidden="true" />
        Tentar novamente
      </button>
    </EmptyState>
    <LoadingSkeleton v-else-if="loading" label="Carregando painel" />
    <div v-else-if="recentLoans.length" class="loan-grid">
      <LoanCard v-for="loan in recentLoans" :key="loan.id" :loan="loan" />
    </div>
    <EmptyState
      v-else
      title="Nenhuma solicitação ainda"
      description="Comece por uma simulação para conhecer as condições antes de solicitar."
    >
      <RouterLink class="button button--primary" :to="{ name: 'loan-simulation' }"
        >Fazer simulação</RouterLink
      >
    </EmptyState>
  </AppShell>
</template>

<style scoped>
.dashboard-warning {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
}
</style>
