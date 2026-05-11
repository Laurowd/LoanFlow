<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { requestLoan, simulateLoan, type LoanSimulation } from '../../services/loan-service'

const router = useRouter()
const amount = ref(3500)
const installments = ref(8)
const simulation = ref<LoanSimulation | null>(null)
const loading = ref(false)
const requesting = ref(false)
const error = ref('')

const canSimulate = computed(() => amount.value > 0 && installments.value > 0 && !loading.value)

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatPercent(value: number) {
  return `${value.toFixed(1).replace('.', ',')}%`
}

async function simulate() {
  if (!canSimulate.value) {
    return
  }

  loading.value = true
  error.value = ''

  try {
    simulation.value = await simulateLoan({ amount: amount.value, installments: installments.value })
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível simular.'
  } finally {
    loading.value = false
  }
}

async function createLoan() {
  if (!simulation.value || requesting.value) {
    return
  }

  requesting.value = true
  error.value = ''

  try {
    const result = await requestLoan({ amount: simulation.value.amount, installments: simulation.value.installments })
    await router.push({ name: 'loan-details', params: { id: result.loan.id } })
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível solicitar.'
  } finally {
    requesting.value = false
  }
}
</script>

<template>
  <AppShell
    title="Simular empréstimo"
    subtitle="Teste a regra híbrida: valor, score, renda e parcela definem aprovação automática ou revisão."
  >
    <div class="split-layout">
      <section class="panel">
        <span class="eyebrow">Condições</span>
        <h2>Monte uma proposta</h2>
        <form class="form-grid" @submit.prevent="simulate">
          <label>
            Valor solicitado
            <input v-model.number="amount" type="number" min="100" step="100" />
          </label>
          <label>
            Parcelas
            <input v-model.number="installments" type="number" min="1" max="36" />
          </label>
          <button class="button button--primary" type="submit" :disabled="!canSimulate">
            {{ loading ? 'Simulando' : 'Simular' }}
          </button>
        </form>
        <p v-if="error" class="form-error">{{ error }}</p>
      </section>

      <section class="panel panel--dark">
        <template v-if="simulation">
          <div class="result-header">
            <div>
              <span class="eyebrow">Resultado</span>
              <h2>{{ formatCurrency(simulation.totalPayable) }}</h2>
            </div>
            <StatusBadge :status="simulation.decision.status" />
          </div>

          <dl class="metric-list">
            <div>
              <dt>Parcela</dt>
              <dd>{{ formatCurrency(simulation.installmentValue) }}</dd>
            </div>
            <div>
              <dt>Juros</dt>
              <dd>{{ formatPercent(simulation.interestRate) }}</dd>
            </div>
            <div>
              <dt>Comprometimento</dt>
              <dd>{{ formatPercent(simulation.decision.incomeCommitment * 100) }}</dd>
            </div>
          </dl>

          <p>{{ simulation.decision.reason }}</p>
          <button class="button button--primary" type="button" :disabled="requesting" @click="createLoan">
            {{ requesting ? 'Enviando' : 'Solicitar agora' }}
          </button>
        </template>

        <div v-else class="empty-state empty-state--dark">
          A simulação aparecerá aqui com parcela, total e decisão da política de crédito.
        </div>
      </section>
    </div>
  </AppShell>
</template>
