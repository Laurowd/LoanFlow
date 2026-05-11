<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import InstallmentTable from '../../components/InstallmentTable.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { approveLoan, getAdminLoan, rejectLoan, type LoanDetails } from '../../services/loan-service'

const route = useRoute()
const details = ref<LoanDetails | null>(null)
const rejectionReason = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')

const loanId = computed(() => String(route.params.id))
const loan = computed(() => details.value?.loan ?? null)
const installments = computed(() => details.value?.installments ?? [])
const incomeCommitment = computed(() => {
  if (!loan.value?.user_monthly_income) {
    return 0
  }

  return Number(loan.value.installment_value) / Number(loan.value.user_monthly_income)
})

const riskLevel = computed(() => {
  const score = Number(loan.value?.user_credit_score ?? 0)

  if (score >= 720 && incomeCommitment.value <= 0.25) {
    return 'Baixo'
  }

  if (score >= 650 && incomeCommitment.value <= 0.3) {
    return 'Moderado'
  }

  return 'Alto'
})

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1).replace('.', ',')}%`
}

async function loadDetails() {
  loading.value = true
  error.value = ''

  try {
    details.value = await getAdminLoan(loanId.value)
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível carregar a proposta.'
  } finally {
    loading.value = false
  }
}

async function approve() {
  saving.value = true
  error.value = ''

  try {
    details.value = await approveLoan(loanId.value)
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível aprovar.'
  } finally {
    saving.value = false
  }
}

async function reject() {
  if (!rejectionReason.value.trim()) {
    error.value = 'Informe uma justificativa para rejeitar.'
    return
  }

  saving.value = true
  error.value = ''

  try {
    const rejectedLoan = await rejectLoan(loanId.value, rejectionReason.value)
    if (details.value) {
      details.value = { ...details.value, loan: rejectedLoan }
    }
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível rejeitar.'
  } finally {
    saving.value = false
  }
}

onMounted(loadDetails)
</script>

<template>
  <AppShell title="Revisar proposta" subtitle="Decida com base em renda, score, parcela e regra de risco." section="admin">
    <p v-if="error" class="form-error">{{ error }}</p>
    <div v-if="loading" class="empty-state">Carregando proposta...</div>

    <template v-else-if="loan">
      <section class="detail-strip detail-strip--admin">
        <div>
          <span class="eyebrow">Cliente</span>
          <strong>{{ loan.user_name }}</strong>
          <small>{{ loan.user_email }}</small>
        </div>
        <div>
          <span class="eyebrow">Valor</span>
          <strong>{{ formatCurrency(loan.amount) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Risco</span>
          <strong>{{ riskLevel }}</strong>
          <small>{{ formatPercent(incomeCommitment) }} da renda</small>
        </div>
        <StatusBadge :status="loan.status" />
      </section>

      <div class="split-layout">
        <section class="panel">
          <span class="eyebrow">Perfil de crédito</span>
          <dl class="metric-list">
            <div>
              <dt>Score</dt>
              <dd>{{ loan.user_credit_score }}</dd>
            </div>
            <div>
              <dt>Renda mensal</dt>
              <dd>{{ loan.user_monthly_income ? formatCurrency(loan.user_monthly_income) : '-' }}</dd>
            </div>
            <div>
              <dt>Parcela</dt>
              <dd>{{ formatCurrency(loan.installment_value) }}</dd>
            </div>
          </dl>
          <p>{{ loan.decision_reason }}</p>
        </section>

        <section class="panel panel--decision">
          <span class="eyebrow">Decisão manual</span>
          <h2>{{ loan.status === 'pending_review' ? 'Registrar análise' : 'Decisão já registrada' }}</h2>
          <textarea
            v-model="rejectionReason"
            rows="4"
            :disabled="loan.status !== 'pending_review'"
            placeholder="Justificativa para rejeição, quando necessário"
          />
          <div class="button-row">
            <button
              class="button button--primary"
              type="button"
              :disabled="saving || loan.status !== 'pending_review'"
              @click="approve"
            >
              Aprovar
            </button>
            <button
              class="button button--danger"
              type="button"
              :disabled="saving || loan.status !== 'pending_review'"
              @click="reject"
            >
              Rejeitar
            </button>
          </div>
        </section>
      </div>

      <section class="section-heading">
        <div>
          <span class="eyebrow">Parcelas</span>
          <h2>Cronograma gerado</h2>
        </div>
      </section>
      <InstallmentTable v-if="installments.length" :installments="installments" />
      <div v-else class="empty-state">O cronograma nasce após a aprovação da proposta.</div>
    </template>
  </AppShell>
</template>
