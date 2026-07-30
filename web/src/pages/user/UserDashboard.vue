<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, CircleDollarSign, Clock3, FileText, RefreshCw } from '@lucide/vue'
import AppShell from '../../components/AppShell.vue'
import EmptyState from '../../components/EmptyState.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import LoanCard from '../../components/LoanCard.vue'
import MetricCard from '../../components/MetricCard.vue'
import { getLoan, getMyLoans, type Installment, type Loan } from '../../services/loan-service'
import { formatCurrency, formatDate } from '../../shared/formatters'
import { isApprovedLoan, isOpenLoan } from '../../shared/status'
import { useAuthStore } from '../../stores/auth-store'

const auth = useAuthStore()
const loans = ref<Loan[]>([])
const nextInstallment = ref<Installment | null>(null)
const loading = ref(true)
const error = ref('')

const automaticAnalysisCeiling = 5000
const openLoans = computed(() => loans.value.filter((loan) => isOpenLoan(loan.status)))
const approvedLoans = computed(() => loans.value.filter((loan) => isApprovedLoan(loan.status)))
const recentLoans = computed(() => loans.value.slice(0, 3))
const firstName = computed(() => auth.user?.name?.trim().split(/\s+/)[0] ?? 'cliente')

async function loadNextInstallment() {
  const results = await Promise.allSettled(approvedLoans.value.map((loan) => getLoan(loan.id)))
  const installments = results.flatMap((result) =>
    result.status === 'fulfilled' ? result.value.installments : [],
  )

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

  try {
    await auth.refreshProfile()
    loans.value = await getMyLoans()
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
        :value="openLoans.length"
        description="Propostas em revisão ou contratos ainda não quitados."
        :icon="FileText"
      />

      <MetricCard
        label="Próxima parcela"
        :value="nextInstallment ? formatCurrency(nextInstallment.amount) : '—'"
        :description="
          nextInstallment
            ? `Vencimento em ${formatDate(nextInstallment.due_date)}.`
            : 'Nenhuma parcela pendente no momento.'
        "
        :icon="Clock3"
      />
    </div>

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
