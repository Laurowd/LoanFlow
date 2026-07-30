<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, CircleCheck, RefreshCw, ShieldCheck } from '@lucide/vue'
import AppShell from '../../components/AppShell.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import EmptyState from '../../components/EmptyState.vue'
import InstallmentTable from '../../components/InstallmentTable.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { getLoan, payInstallment, type LoanDetails } from '../../services/loan-service'
import { formatCurrency, formatDate, shortId } from '../../shared/formatters'
import { formatDecisionReason } from '../../shared/loan-copy'

const route = useRoute()
const details = ref<LoanDetails | null>(null)
const loading = ref(true)
const error = ref('')
const success = ref('')
const refreshWarning = ref('')
const payingId = ref<string | null>(null)
const confirmingInstallmentId = ref<string | null>(null)

const loanId = computed(() => String(route.params.id))
const loan = computed(() => details.value?.loan ?? null)
const installments = computed(() => details.value?.installments ?? [])
const paidInstallments = computed(
  () => installments.value.filter((installment) => installment.status === 'paid').length,
)
const paymentProgress = computed(() =>
  installments.value.length
    ? Math.round((paidInstallments.value / installments.value.length) * 100)
    : 0,
)
const nextPendingInstallment = computed(
  () =>
    installments.value
      .filter((installment) => ['pending', 'overdue'].includes(installment.status))
      .slice()
      .sort(
        (first, second) => new Date(first.due_date).getTime() - new Date(second.due_date).getTime(),
      )[0] ?? null,
)

async function loadDetails() {
  loading.value = true
  error.value = ''
  refreshWarning.value = ''

  try {
    details.value = await getLoan(loanId.value)
  } catch (requestError) {
    error.value =
      requestError instanceof Error ? requestError.message : 'Não foi possível carregar o contrato.'
  } finally {
    loading.value = false
  }
}

function requestPayment(id: string) {
  confirmingInstallmentId.value = id
}

async function confirmPayment() {
  const id = confirmingInstallmentId.value

  if (!id) {
    return
  }

  payingId.value = id
  error.value = ''
  success.value = ''
  refreshWarning.value = ''

  try {
    const paymentResult = await payInstallment(id)

    if (details.value) {
      details.value = {
        loan: paymentResult.loan,
        installments: details.value.installments.map((installment) =>
          installment.id === paymentResult.installment.id ? paymentResult.installment : installment,
        ),
      }
    }

    success.value = 'Pagamento registrado com sucesso.'
    loading.value = true

    try {
      details.value = await getLoan(loanId.value)
    } catch {
      refreshWarning.value =
        'O pagamento foi confirmado, mas não foi possível atualizar todos os dados do contrato. Os dados exibidos refletem a confirmação recebida.'
    } finally {
      loading.value = false
    }
  } catch (requestError) {
    error.value =
      requestError instanceof Error ? requestError.message : 'Não foi possível pagar a parcela.'
  } finally {
    payingId.value = null
    confirmingInstallmentId.value = null
  }
}

onMounted(loadDetails)
</script>

<template>
  <AppShell
    title="Detalhes do empréstimo"
    subtitle="Condições, decisão e cronograma em uma única leitura."
  >
    <RouterLink class="back-link" :to="{ name: 'my-loans' }">
      <ArrowLeft :size="17" aria-hidden="true" />
      Voltar para empréstimos
    </RouterLink>
    <EmptyState
      v-if="error && !details"
      title="Não foi possível carregar o contrato"
      :description="error"
      tone="error"
    >
      <button class="button button--quiet" type="button" @click="loadDetails">
        <RefreshCw :size="16" aria-hidden="true" />
        Tentar novamente
      </button>
    </EmptyState>
    <p v-else-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-if="success" class="form-success success-message" role="status">
      <CircleCheck :size="18" aria-hidden="true" />
      {{ success }}
    </p>
    <div v-if="refreshWarning" class="form-error refresh-warning" role="alert">
      <span>{{ refreshWarning }}</span>
      <button class="button button--quiet" type="button" @click="loadDetails">
        <RefreshCw :size="16" aria-hidden="true" />
        Atualizar contrato
      </button>
    </div>
    <LoadingSkeleton v-if="loading" label="Carregando detalhes do empréstimo" :cards="3" />

    <template v-else-if="loan && !(error && !details)">
      <div class="contract-meta">
        <span>Contrato {{ shortId(loan.id) }}</span>
        <span>Solicitado em {{ formatDate(loan.created_at) }}</span>
      </div>

      <section class="detail-strip">
        <div>
          <span class="eyebrow">Valor contratado</span>
          <strong class="figure">{{ formatCurrency(loan.amount) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Parcela</span>
          <strong class="figure">{{ formatCurrency(loan.installment_value) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Total</span>
          <strong class="figure">{{ formatCurrency(loan.total_payable) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Próximo vencimento</span>
          <strong class="figure">{{
            nextPendingInstallment ? formatDate(nextPendingInstallment.due_date) : '—'
          }}</strong>
          <small :class="{ figure: nextPendingInstallment }">{{
            nextPendingInstallment
              ? formatCurrency(nextPendingInstallment.amount)
              : 'Sem parcelas pendentes'
          }}</small>
        </div>
        <div class="detail-status">
          <span class="eyebrow">Situação</span>
          <StatusBadge :status="loan.status" />
        </div>
      </section>

      <section class="panel decision-panel">
        <span class="decision-panel__icon"><ShieldCheck :size="22" aria-hidden="true" /></span>
        <div>
          <span class="eyebrow">Decisão de crédito</span>
          <h2>{{ formatDecisionReason(loan.decision_reason, loan.status) }}</h2>
        </div>
      </section>

      <section class="section-heading">
        <div>
          <span class="eyebrow">Cobranças</span>
          <h2>Parcelas</h2>
        </div>
        <div
          v-if="installments.length"
          class="payment-progress"
          aria-label="Progresso de pagamento"
        >
          <span>{{ paidInstallments }} de {{ installments.length }} pagas</span>
          <span class="route-bar">
            <progress :value="paymentProgress" max="100">{{ paymentProgress }}%</progress>
            <span
              class="route-bar__node"
              aria-hidden="true"
              :style="{ left: `${paymentProgress}%` }"
            ></span>
          </span>
        </div>
      </section>

      <InstallmentTable
        v-if="installments.length"
        :installments="installments"
        :paying-id="payingId"
        allow-payment
        @pay="requestPayment"
      />
      <EmptyState
        v-else
        title="Cronograma ainda não gerado"
        description="As parcelas serão criadas quando o empréstimo for aprovado."
      />
    </template>

    <ConfirmDialog
      :open="Boolean(confirmingInstallmentId)"
      title="Confirmar pagamento"
      description="Esta ação registrará o pagamento da parcela selecionada neste ambiente."
      confirm-label="Confirmar pagamento"
      :loading="Boolean(payingId)"
      @confirm="confirmPayment"
      @cancel="confirmingInstallmentId = null"
    />
  </AppShell>
</template>

<style scoped>
.success-message,
.contract-meta,
.decision-panel {
  display: flex;
  align-items: center;
}

.success-message {
  gap: var(--space-2);
}

.refresh-warning {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.refresh-warning .button {
  flex: 0 0 auto;
}

.contract-meta {
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  font-family: var(--font-mono);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.detail-status {
  border-right: 0 !important;
}

.decision-panel {
  align-items: flex-start;
  gap: var(--space-4);
}

.decision-panel__icon {
  width: 44px;
  height: 44px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
}

.decision-panel > div {
  display: grid;
  gap: var(--space-2);
}

.decision-panel h2 {
  max-width: 52ch;
  font-size: var(--font-size-lg);
}

.payment-progress {
  min-width: 220px;
  display: grid;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  font-weight: 700;
  text-align: right;
}

.route-bar {
  position: relative;
  display: block;
}

.route-bar progress {
  width: 100%;
  height: 4px;
  overflow: hidden;
  appearance: none;
  background: var(--color-surface-muted);
  border: 0;
  border-radius: 999px;
}

.route-bar progress::-webkit-progress-bar {
  background: var(--color-surface-muted);
}

.route-bar progress::-webkit-progress-value {
  background: var(--color-accent);
}

.route-bar progress::-moz-progress-bar {
  background: var(--color-accent);
}

.route-bar__node {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  background: var(--color-accent);
  border: 2px solid var(--color-canvas);
  border-radius: 50%;
  transform: translate(-50%, -50%);
  filter: drop-shadow(0 0 6px rgba(59, 212, 160, 0.45));
}

@media (max-width: 767px) {
  .refresh-warning {
    align-items: stretch;
    flex-direction: column;
  }

  .payment-progress {
    min-width: 0;
    text-align: left;
  }
}
</style>
