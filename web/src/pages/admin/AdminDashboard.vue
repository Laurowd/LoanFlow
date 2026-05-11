<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import LoanCard from '../../components/LoanCard.vue'
import { getAdminLoans, type Loan } from '../../services/loan-service'

const loans = ref<Loan[]>([])
const loading = ref(true)
const error = ref('')

const pendingLoans = computed(() => loans.value.filter((loan) => loan.status === 'pending_review'))
const approvedLoans = computed(() => loans.value.filter((loan) => ['approved', 'auto_approved', 'active'].includes(loan.status)))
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
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível carregar a operação.'
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <AppShell
    title="Mesa de crédito"
    subtitle="Priorize propostas pendentes, aprove solicitações seguras e registre decisões manuais."
    section="admin"
  >
    <div class="dashboard-grid dashboard-grid--four">
      <section class="stat-panel">
        <span class="eyebrow">Pendentes</span>
        <strong>{{ pendingLoans.length }}</strong>
        <p>Aguardando decisão manual.</p>
      </section>
      <section class="stat-panel">
        <span class="eyebrow">Aprovados</span>
        <strong>{{ approvedLoans.length }}</strong>
        <p>Contratos liberados pela regra ou por admin.</p>
      </section>
      <section class="stat-panel">
        <span class="eyebrow">Rejeitados</span>
        <strong>{{ rejectedLoans.length }}</strong>
        <p>Propostas negadas com justificativa.</p>
      </section>
      <section class="stat-panel stat-panel--alert">
        <span class="eyebrow">Risco alto</span>
        <strong>{{ highRiskLoans.length }}</strong>
        <p>Score baixo ou parcela acima de 30% da renda.</p>
      </section>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <section class="section-heading">
      <div>
        <span class="eyebrow">Fila de revisão</span>
        <h2>Propostas mais recentes</h2>
      </div>
      <RouterLink class="button button--quiet" :to="{ name: 'admin-loans' }">Abrir fila</RouterLink>
    </section>

    <div v-if="loading" class="empty-state">Carregando operação...</div>
    <div v-else-if="pendingLoans.length" class="loan-grid">
      <LoanCard v-for="loan in pendingLoans.slice(0, 4)" :key="loan.id" :loan="loan" admin />
    </div>
    <div v-else class="empty-state">Nenhuma proposta pendente no momento.</div>
  </AppShell>
</template>
