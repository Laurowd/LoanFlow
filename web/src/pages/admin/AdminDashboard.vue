<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, CircleCheck, CircleX, Clock3, RefreshCw, TriangleAlert } from '@lucide/vue'
import AppShell from '../../components/AppShell.vue'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import LoanCard from '../../components/LoanCard.vue'
import MetricCard from '../../components/MetricCard.vue'
import { getAdminLoans, type Loan } from '../../services/loan-service'

const loans = ref<Loan[]>([])
const historyTruncated = ref(false)
const loading = ref(true)
const error = ref('')
const dashboardLoanLimit = 25

const pendingLoans = computed(() => loans.value.filter((loan) => loan.status === 'pending_review'))
const approvedLoans = computed(() =>
  loans.value.filter((loan) => ['approved', 'auto_approved', 'active'].includes(loan.status)),
)
const rejectedLoans = computed(() => loans.value.filter((loan) => loan.status === 'rejected'))
const highRiskLoans = computed(() =>
  pendingLoans.value.filter((loan) => {
    const score = Number(loan.user_credit_score ?? 0)
    const income = Number(loan.user_monthly_income ?? 0)
    const installment = Number(loan.installment_value)
    return score < 650 || (income > 0 && installment / income > 0.3)
  }),
)
const emptyQueueTitle = computed(() =>
  historyTruncated.value ? 'Nenhuma pendência na amostra recente' : 'Fila pendente zerada',
)
const emptyQueueDescription = computed(() =>
  historyTruncated.value
    ? `Não há propostas aguardando decisão entre as ${dashboardLoanLimit} mais recentes. Consulte a fila para verificar as demais páginas.`
    : 'Não há propostas aguardando decisão manual neste momento.',
)

async function loadDashboard() {
  loading.value = true
  error.value = ''
  historyTruncated.value = false

  try {
    const page = await getAdminLoans({ limit: dashboardLoanLimit })
    loans.value = page.loans
    historyTruncated.value = page.nextCursor !== null
  } catch (requestError) {
    error.value =
      requestError instanceof Error ? requestError.message : 'Não foi possível carregar a operação.'
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <AppShell
    title="Mesa de crédito"
    subtitle="Indicadores essenciais para priorizar a fila e conduzir decisões manuais com consistência."
    section="admin"
  >
    <div v-if="!loading && !error" class="dashboard-grid dashboard-grid--four">
      <MetricCard
        label="Pendentes recentes"
        :value="pendingLoans.length"
        :description="`Aguardando decisão entre as ${dashboardLoanLimit} propostas mais recentes.`"
        :icon="Clock3"
        tone="warning"
      />
      <MetricCard
        label="Aprovados recentes"
        :value="approvedLoans.length"
        :description="`Liberados entre as ${dashboardLoanLimit} propostas mais recentes.`"
        :icon="CircleCheck"
      />
      <MetricCard
        label="Rejeitados recentes"
        :value="rejectedLoans.length"
        :description="`Decisões negativas entre as ${dashboardLoanLimit} propostas mais recentes.`"
        :icon="CircleX"
      />
      <MetricCard
        label="Risco recente"
        :value="highRiskLoans.length"
        description="Na amostra: score abaixo de 650 ou parcela acima de 30% da renda."
        :icon="TriangleAlert"
        tone="warning"
      />
    </div>

    <p v-if="!loading && !error && historyTruncated" class="dashboard-scope" role="status">
      <TriangleAlert :size="17" aria-hidden="true" />
      Estes indicadores são uma amostra recente. A fila completa é carregada em páginas sob demanda.
    </p>

    <section v-if="!loading && !error" class="section-heading">
      <div>
        <span class="eyebrow">Fila de revisão</span>
        <h2>Propostas pendentes mais recentes</h2>
      </div>
      <RouterLink class="button button--primary" :to="{ name: 'admin-loans' }">
        Abrir fila de propostas
        <ArrowRight :size="17" aria-hidden="true" />
      </RouterLink>
    </section>

    <EmptyState
      v-if="error"
      title="Não foi possível carregar a operação"
      :description="error"
      tone="error"
    >
      <button class="button button--quiet" type="button" @click="loadDashboard">
        <RefreshCw :size="16" aria-hidden="true" />
        Tentar novamente
      </button>
    </EmptyState>
    <LoadingSkeleton v-else-if="loading" label="Carregando operação" :cards="4" />
    <div v-else-if="pendingLoans.length" class="loan-grid">
      <LoanCard v-for="loan in pendingLoans.slice(0, 4)" :key="loan.id" :loan="loan" admin />
    </div>
    <EmptyState v-else :title="emptyQueueTitle" :description="emptyQueueDescription" />
  </AppShell>
</template>

<style scoped>
.dashboard-scope {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}
</style>
