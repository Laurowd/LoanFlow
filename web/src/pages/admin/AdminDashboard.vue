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
const loading = ref(true)
const error = ref('')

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

async function loadDashboard() {
  loading.value = true
  error.value = ''

  try {
    loans.value = await getAdminLoans()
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
        label="Pendentes"
        :value="pendingLoans.length"
        description="Aguardando decisão manual."
        :icon="Clock3"
        tone="warning"
      />
      <MetricCard
        label="Aprovados"
        :value="approvedLoans.length"
        description="Liberados pela regra ou pela operação."
        :icon="CircleCheck"
      />
      <MetricCard
        label="Rejeitados"
        :value="rejectedLoans.length"
        description="Decisões negativas registradas."
        :icon="CircleX"
      />
      <MetricCard
        label="Atenção de risco"
        :value="highRiskLoans.length"
        description="Score abaixo de 650 ou parcela acima de 30% da renda."
        :icon="TriangleAlert"
        tone="warning"
      />
    </div>

    <section v-if="!loading && !error" class="section-heading">
      <div>
        <span class="eyebrow">Fila de revisão</span>
        <h2>Propostas mais recentes</h2>
      </div>
      <RouterLink class="button button--primary" :to="{ name: 'admin-loans' }">
        Abrir fila completa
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
    <EmptyState
      v-else
      title="Fila pendente zerada"
      description="Não há propostas aguardando decisão manual neste momento."
    />
  </AppShell>
</template>
