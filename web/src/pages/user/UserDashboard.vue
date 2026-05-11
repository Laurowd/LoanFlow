<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import LoanCard from '../../components/LoanCard.vue'
import { getMyLoans, type Loan } from '../../services/loan-service'
import { useAuthStore } from '../../stores/auth-store'

const auth = useAuthStore()
const loans = ref<Loan[]>([])
const loading = ref(true)
const error = ref('')

const monthlyIncome = computed(() => Number(auth.user?.monthly_income ?? 0))
const availableCredit = computed(() => Math.max(monthlyIncome.value * 6, 0))
const openLoans = computed(() => loans.value.filter((loan) => !['rejected', 'paid'].includes(loan.status)))
const approvedLoans = computed(() => loans.value.filter((loan) => ['auto_approved', 'approved', 'active'].includes(loan.status)))
const nextLoan = computed(() => approvedLoans.value[0] ?? null)
const recentLoans = computed(() => loans.value.slice(0, 3))

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

async function loadDashboard() {
  loading.value = true
  error.value = ''

  try {
    await auth.refreshProfile()
    loans.value = await getMyLoans()
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível carregar o painel.'
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)
</script>

<template>
  <AppShell
    title="Visão da conta"
    subtitle="Acompanhe crédito disponível, solicitações recentes e próximos pagamentos."
  >
    <div class="dashboard-grid">
      <section class="stat-panel stat-panel--large">
        <span class="eyebrow">Limite estimado</span>
        <strong>{{ formatCurrency(availableCredit) }}</strong>
        <p>Baseado em uma regra simples de renda para demonstração do fluxo.</p>
        <RouterLink class="button button--primary" :to="{ name: 'loan-simulation' }">Simular empréstimo</RouterLink>
      </section>

      <section class="stat-panel">
        <span class="eyebrow">Contratos abertos</span>
        <strong>{{ openLoans.length }}</strong>
        <p>Solicitações em revisão ou contratos ainda não quitados.</p>
      </section>

      <section class="stat-panel">
        <span class="eyebrow">Próxima parcela</span>
        <strong>{{ nextLoan ? formatCurrency(nextLoan.installment_value) : 'Sem cobrança' }}</strong>
        <p>{{ nextLoan ? `${nextLoan.installments} parcelas contratadas` : 'Faça uma simulação para começar.' }}</p>
      </section>
    </div>

    <p v-if="error" class="form-error">{{ error }}</p>

    <section class="section-heading">
      <div>
        <span class="eyebrow">Histórico</span>
        <h2>Empréstimos recentes</h2>
      </div>
      <RouterLink class="button button--quiet" :to="{ name: 'my-loans' }">Ver todos</RouterLink>
    </section>

    <div v-if="loading" class="empty-state">Carregando contratos...</div>
    <div v-else-if="recentLoans.length" class="loan-grid">
      <LoanCard v-for="loan in recentLoans" :key="loan.id" :loan="loan" />
    </div>
    <div v-else class="empty-state">
      Nenhuma solicitação ainda. A primeira simulação já mostra a regra híbrida funcionando.
    </div>
  </AppShell>
</template>
