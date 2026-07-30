<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  CircleCheck,
  Minus,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  WalletCards,
  X,
} from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import EmptyState from '../../components/EmptyState.vue'
import InstallmentTable from '../../components/InstallmentTable.vue'
import LoadingSkeleton from '../../components/LoadingSkeleton.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { ApiClientError, isAmbiguousRequestError } from '../../services/api'
import {
  approveLoan,
  getAdminLoan,
  rejectLoan,
  type LoanDetails,
} from '../../services/loan-service'
import { formatCurrency, formatDate, formatPercent, shortId } from '../../shared/formatters'
import { formatDecisionReason } from '../../shared/loan-copy'

const route = useRoute()
const details = ref<LoanDetails | null>(null)
const rejectionReason = ref('')
const loading = ref(true)
const savingAction = ref<'approve' | 'reject' | null>(null)
const confirmingAction = ref<'approve' | 'reject' | null>(null)
const error = ref('')
const success = ref('')

const loanId = computed(() => String(route.params.id))
const loan = computed(() => details.value?.loan ?? null)
const installments = computed(() => details.value?.installments ?? [])
const incomeCommitment = computed<number | null>(() => {
  if (!loan.value?.user_monthly_income) {
    return null
  }

  return Number(loan.value.installment_value) / Number(loan.value.user_monthly_income)
})

const riskLevel = computed(() => {
  const score = Number(loan.value?.user_credit_score ?? 0)
  const commitment = incomeCommitment.value

  if (!loan.value?.user_monthly_income || !loan.value?.user_credit_score || commitment === null) {
    return 'Indisponível'
  }

  if (score >= 720 && commitment <= 0.25) {
    return 'Baixo'
  }

  if (score >= 650 && commitment <= 0.3) {
    return 'Moderado'
  }

  return 'Alto'
})

const riskTone = computed(() =>
  riskLevel.value === 'Alto' ? 'high' : riskLevel.value === 'Moderado' ? 'medium' : 'low',
)
const canDecide = computed(() => loan.value?.status === 'pending_review' && !savingAction.value)
const policyCriteria = computed(() => [
  {
    label: 'Valor solicitado de até R$ 5.000',
    met: loan.value ? Number(loan.value.amount) <= 5000 : null,
  },
  {
    label: 'Score de crédito a partir de 650',
    met: loan.value?.user_credit_score == null ? null : Number(loan.value.user_credit_score) >= 650,
  },
  {
    label: 'Parcela em até 30% da renda',
    met: incomeCommitment.value === null ? null : incomeCommitment.value <= 0.3,
  },
])

async function loadDetails() {
  loading.value = true
  error.value = ''

  try {
    details.value = await getAdminLoan(loanId.value)
  } catch (requestError) {
    error.value =
      requestError instanceof Error ? requestError.message : 'Não foi possível carregar a proposta.'
  } finally {
    loading.value = false
  }
}

function requestApproval() {
  confirmingAction.value = 'approve'
}

function requestRejection() {
  const reasonLength = rejectionReason.value.trim().length

  if (reasonLength === 0) {
    error.value = 'Informe uma justificativa para rejeitar.'
    return
  }

  if (reasonLength < 3 || reasonLength > 1_000) {
    error.value = 'Informe uma justificativa entre 3 e 1.000 caracteres.'
    return
  }

  confirmingAction.value = 'reject'
}

async function confirmDecision() {
  const action = confirmingAction.value

  if (!action) {
    return
  }

  savingAction.value = action
  error.value = ''
  success.value = ''

  try {
    if (action === 'approve') {
      details.value = await approveLoan(loanId.value)
      success.value = 'Proposta aprovada com sucesso.'
    } else {
      const rejectedLoan = await rejectLoan(loanId.value, rejectionReason.value.trim())
      if (details.value) {
        details.value = { ...details.value, loan: rejectedLoan }
      }
      success.value = 'Proposta rejeitada e justificativa registrada.'
    }
  } catch (requestError) {
    const shouldReconcile =
      isAmbiguousRequestError(requestError) ||
      (requestError instanceof ApiClientError && requestError.code === 'LOAN_NOT_PENDING')

    if (shouldReconcile) {
      try {
        const refreshedDetails = await getAdminLoan(loanId.value)

        if (refreshedDetails.loan.status !== 'pending_review') {
          details.value = refreshedDetails
          success.value =
            action === 'approve' && refreshedDetails.loan.status === 'approved'
              ? 'A aprovação foi confirmada e os dados da proposta foram atualizados.'
              : action === 'reject' && refreshedDetails.loan.status === 'rejected'
                ? 'A rejeição foi confirmada e os dados da proposta foram atualizados.'
                : 'A proposta já recebeu uma decisão. Os dados exibidos foram atualizados.'
          return
        }
      } catch {
        // Preserve the original transition error when reconciliation is unavailable.
      }
    }

    error.value =
      requestError instanceof Error ? requestError.message : 'Não foi possível registrar a decisão.'
  } finally {
    savingAction.value = null
    confirmingAction.value = null
  }
}

onMounted(loadDetails)
</script>

<template>
  <AppShell
    title="Revisar proposta"
    subtitle="Analise perfil, capacidade de pagamento e condições antes de registrar a decisão."
    section="admin"
  >
    <RouterLink class="back-link" :to="{ name: 'admin-loans' }">
      <ArrowLeft :size="17" aria-hidden="true" />
      Voltar para a fila
    </RouterLink>

    <EmptyState
      v-if="error && !details"
      title="Não foi possível carregar a proposta"
      :description="error"
      tone="error"
    >
      <button class="button button--quiet" type="button" @click="loadDetails">
        <RefreshCw :size="16" aria-hidden="true" />
        Tentar novamente
      </button>
    </EmptyState>
    <div v-else-if="error" class="form-error decision-error" role="alert">
      <span>{{ error }}</span>
      <button class="button button--quiet" type="button" @click="loadDetails">
        <RefreshCw :size="16" aria-hidden="true" />
        Atualizar proposta
      </button>
    </div>
    <p v-if="success" class="form-success success-message" role="status">
      <CircleCheck :size="18" aria-hidden="true" />
      {{ success }}
    </p>
    <LoadingSkeleton v-if="loading" label="Carregando proposta" :cards="3" />

    <template v-else-if="loan && !(error && !details)">
      <div class="proposal-meta">
        <span>Proposta {{ shortId(loan.id) }}</span>
        <span>Recebida em {{ formatDate(loan.created_at) }}</span>
      </div>

      <section class="detail-strip detail-strip--admin">
        <div>
          <span class="eyebrow">Cliente</span>
          <strong>{{ loan.user_name ?? 'Cliente' }}</strong>
          <small>{{ loan.user_email }}</small>
        </div>
        <div>
          <span class="eyebrow">Valor solicitado</span>
          <strong class="figure">{{ formatCurrency(loan.amount) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Parcela</span>
          <strong class="figure">{{ formatCurrency(loan.installment_value) }}</strong>
          <small class="figure">{{ loan.installments }} parcelas</small>
        </div>
        <div class="risk-summary" :class="`risk-summary--${riskTone}`">
          <span class="eyebrow">Risco estimado</span>
          <strong>{{ riskLevel }}</strong>
          <small :class="{ figure: incomeCommitment !== null }">{{
            incomeCommitment === null
              ? 'Dados insuficientes'
              : `${formatPercent(incomeCommitment, true)} da renda`
          }}</small>
        </div>
        <div class="detail-status">
          <span class="eyebrow">Situação</span>
          <StatusBadge :status="loan.status" />
        </div>
      </section>

      <div class="review-layout">
        <div class="review-evidence">
          <section class="panel evidence-panel">
            <div class="panel-heading">
              <span class="panel-icon"><UserRound :size="20" aria-hidden="true" /></span>
              <div>
                <span class="eyebrow">Perfil de crédito</span>
                <h2>Capacidade do cliente</h2>
              </div>
            </div>
            <dl class="metric-list">
              <div>
                <dt>Score</dt>
                <dd class="figure">{{ loan.user_credit_score ?? '—' }}</dd>
              </div>
              <div>
                <dt>Renda mensal</dt>
                <dd class="figure">
                  {{ loan.user_monthly_income ? formatCurrency(loan.user_monthly_income) : '—' }}
                </dd>
              </div>
              <div>
                <dt>Comprometimento</dt>
                <dd class="figure">
                  {{ incomeCommitment === null ? '—' : formatPercent(incomeCommitment, true) }}
                </dd>
              </div>
            </dl>
            <div class="criteria-review">
              <span class="eyebrow">Critérios da análise automática</span>
              <ul>
                <li
                  v-for="criterion in policyCriteria"
                  :key="criterion.label"
                  :class="
                    criterion.met === true
                      ? 'criterion--met'
                      : criterion.met === false
                        ? 'criterion--failed'
                        : 'criterion--unknown'
                  "
                >
                  <Check v-if="criterion.met === true" :size="16" aria-hidden="true" />
                  <X v-else-if="criterion.met === false" :size="16" aria-hidden="true" />
                  <Minus v-else :size="16" aria-hidden="true" />
                  <span>{{ criterion.label }}</span>
                  <strong>{{
                    criterion.met === true
                      ? 'Atendido'
                      : criterion.met === false
                        ? 'Não atendido'
                        : 'Sem dados'
                  }}</strong>
                </li>
              </ul>
            </div>
          </section>

          <section class="panel policy-reading">
            <span class="panel-icon"><ShieldCheck :size="20" aria-hidden="true" /></span>
            <div>
              <span class="eyebrow">Leitura da política</span>
              <h2>{{ formatDecisionReason(loan.decision_reason, loan.status) }}</h2>
              <p>Esta descrição reflete o resultado registrado para a proposta.</p>
            </div>
          </section>
        </div>

        <section class="panel decision-panel" :class="{ 'decision-panel--locked': !canDecide }">
          <div class="panel-heading">
            <span class="panel-icon panel-icon--decision">
              <TriangleAlert v-if="canDecide" :size="20" aria-hidden="true" />
              <CircleCheck v-else :size="20" aria-hidden="true" />
            </span>
            <div>
              <span class="eyebrow">Decisão manual</span>
              <h2>{{ canDecide ? 'Registrar análise' : 'Decisão já registrada' }}</h2>
            </div>
          </div>

          <template v-if="canDecide">
            <p class="decision-guidance">
              Revise os indicadores ao lado. A justificativa é obrigatória somente para rejeição.
            </p>
            <label class="form-grid" for="rejection-reason">
              Justificativa para rejeição
              <textarea
                id="rejection-reason"
                v-model="rejectionReason"
                rows="5"
                maxlength="1000"
                placeholder="Registre de forma objetiva o motivo da decisão"
                @input="error = ''"
              />
              <small class="field-hint"
                >Use entre 3 e 1.000 caracteres. O texto será salvo como motivo da rejeição.</small
              >
            </label>
            <div class="decision-actions">
              <button class="button button--primary" type="button" @click="requestApproval">
                <CircleCheck :size="17" aria-hidden="true" />
                Aprovar proposta
              </button>
              <button class="button button--danger" type="button" @click="requestRejection">
                Rejeitar proposta
              </button>
            </div>
          </template>

          <div v-else class="recorded-decision">
            <CircleCheck v-if="loan.status !== 'rejected'" :size="20" aria-hidden="true" />
            <TriangleAlert v-else :size="20" aria-hidden="true" />
            <p>{{ formatDecisionReason(loan.decision_reason, loan.status) }}</p>
          </div>
        </section>
      </div>

      <section class="section-heading">
        <div>
          <span class="eyebrow">Cronograma</span>
          <h2>Parcelas geradas</h2>
        </div>
        <WalletCards :size="22" aria-hidden="true" />
      </section>
      <InstallmentTable v-if="installments.length" :installments="installments" />
      <EmptyState
        v-else
        title="Cronograma ainda não gerado"
        description="As parcelas passam a existir depois que a proposta é aprovada."
      />
    </template>

    <ConfirmDialog
      :open="Boolean(confirmingAction)"
      :title="confirmingAction === 'approve' ? 'Aprovar esta proposta?' : 'Rejeitar esta proposta?'"
      :description="
        confirmingAction === 'approve'
          ? 'A aprovação gerará o cronograma de parcelas e registrará sua decisão.'
          : 'A rejeição será registrada com a justificativa informada.'
      "
      :confirm-label="confirmingAction === 'approve' ? 'Confirmar aprovação' : 'Confirmar rejeição'"
      :tone="confirmingAction === 'reject' ? 'danger' : 'primary'"
      :loading="Boolean(savingAction)"
      @confirm="confirmDecision"
      @cancel="confirmingAction = null"
    />
  </AppShell>
</template>

<style scoped>
.success-message,
.proposal-meta,
.panel-heading,
.policy-reading,
.recorded-decision {
  display: flex;
  align-items: center;
}

.success-message {
  gap: var(--space-2);
}

.decision-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

@media (max-width: 600px) {
  .decision-error {
    align-items: stretch;
    flex-direction: column;
  }
}

.proposal-meta {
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

.risk-summary--high strong,
.risk-summary--high small {
  color: var(--color-danger);
}

.risk-summary--medium strong,
.risk-summary--medium small {
  color: var(--color-warning);
}

.risk-summary--low strong {
  color: var(--color-success);
}

.review-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(340px, 0.92fr);
  gap: var(--space-4);
  align-items: start;
}

.review-evidence {
  display: grid;
  gap: var(--space-4);
}

.panel-heading {
  gap: var(--space-3);
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.panel-heading > div,
.policy-reading > div {
  display: grid;
  gap: var(--space-1);
}

.panel-icon {
  width: 42px;
  height: 42px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
}

.panel-icon--decision {
  color: var(--color-warning);
  background: var(--color-warning-soft);
  border-color: var(--color-warning-border);
}

.policy-reading {
  align-items: flex-start;
  gap: var(--space-4);
}

.criteria-review {
  display: grid;
  gap: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.criteria-review ul {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.criteria-review li {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.criteria-review li strong {
  font-size: var(--font-size-xs);
}

.criterion--met svg,
.criterion--met strong {
  color: var(--color-success);
}

.criterion--failed svg,
.criterion--failed strong {
  color: var(--color-danger);
}

.criterion--unknown svg,
.criterion--unknown strong {
  color: var(--color-text-faint);
}

.policy-reading h2 {
  max-width: 48ch;
  font-size: var(--font-size-lg);
}

.policy-reading p,
.decision-guidance {
  font-size: var(--font-size-sm);
}

.decision-panel {
  position: sticky;
  top: var(--space-5);
  border-color: var(--color-border-strong);
}

.decision-panel--locked {
  background: var(--color-canvas-soft);
}

.decision-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
}

.recorded-decision {
  align-items: flex-start;
  gap: var(--space-3);
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
  padding: var(--space-4);
}

.recorded-decision p {
  color: var(--color-text-soft);
  font-size: var(--font-size-sm);
}

@media (max-width: 1080px) {
  .review-layout {
    grid-template-columns: 1fr;
  }

  .decision-panel {
    position: static;
  }
}

@media (max-width: 520px) {
  .decision-actions {
    grid-template-columns: 1fr;
  }
}
</style>
