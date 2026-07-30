<script setup lang="ts">
import { ArrowRight, Calculator, Check, Info, ShieldCheck } from '@lucide/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { isNavigationFailure, useRouter } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { ApiClientError } from '../../services/api'
import { requestLoan, simulateLoan, type LoanSimulation } from '../../services/loan-service'
import { formatCurrency, formatPercent } from '../../shared/formatters'
import { createIdempotencyKey } from '../../shared/idempotency'
import {
  clearLoanRequestAttempt,
  readLoanRequestAttempt,
  type StoredLoanRequestAttempt,
  writeLoanRequestAttempt,
} from '../../shared/loan-request-attempt'
import { formatDecisionReason } from '../../shared/loan-copy'
import { useAuthStore } from '../../stores/auth-store'

const router = useRouter()
const auth = useAuthStore()
const currentUserId = auth.user?.id ?? ''
const restoredAttempt = readLoanRequestAttempt(currentUserId)
const amount = ref(restoredAttempt?.amount ?? 3500)
const installments = ref(restoredAttempt?.installments ?? 8)
const simulation = ref<LoanSimulation | null>(null)
const loading = ref(false)
const requesting = ref(false)
const error = ref('')
const pendingAttempt = ref<StoredLoanRequestAttempt | null>(restoredAttempt)
const idempotencyKey = ref<string | null>(restoredAttempt?.idempotencyKey ?? null)
const createdLoanId = ref<string | null>(restoredAttempt?.createdLoanId ?? null)
const installmentPresets = [6, 8, 12, 18, 24]
const resumingAttempt = computed(() => Boolean(pendingAttempt.value))

const canSimulate = computed(
  () =>
    Number.isFinite(amount.value) &&
    amount.value >= 100 &&
    amount.value <= 1_000_000 &&
    Number.isInteger(installments.value) &&
    installments.value >= 1 &&
    installments.value <= 36 &&
    !loading.value &&
    !requesting.value,
)

watch([amount, installments], () => {
  if (pendingAttempt.value) {
    return
  }

  simulation.value = null
  idempotencyKey.value = null
  createdLoanId.value = null
  error.value = ''
})

async function simulate() {
  if (!canSimulate.value) {
    return
  }

  loading.value = true
  error.value = ''

  try {
    const requestedAmount = pendingAttempt.value?.amount ?? amount.value
    const requestedInstallments = pendingAttempt.value?.installments ?? installments.value
    const result = await simulateLoan({
      amount: requestedAmount,
      installments: requestedInstallments,
    })

    if (amount.value === requestedAmount && installments.value === requestedInstallments) {
      simulation.value = result

      if (pendingAttempt.value) {
        idempotencyKey.value = pendingAttempt.value.idempotencyKey
        createdLoanId.value = pendingAttempt.value.createdLoanId ?? null
      } else {
        idempotencyKey.value = createIdempotencyKey()
        createdLoanId.value = null
      }
    }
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
    if (!currentUserId) {
      throw new Error('Não foi possível identificar a conta desta solicitação.')
    }

    let attempt = pendingAttempt.value

    if (!attempt) {
      idempotencyKey.value ??= createIdempotencyKey()
      attempt = {
        userId: currentUserId,
        amount: simulation.value.amount,
        installments: simulation.value.installments,
        idempotencyKey: idempotencyKey.value,
      }

      if (!writeLoanRequestAttempt(attempt)) {
        throw new Error(
          'Não foi possível proteger esta tentativa contra reenvios. Verifique o armazenamento do navegador e tente novamente.',
        )
      }

      pendingAttempt.value = attempt
    }

    if (!createdLoanId.value) {
      const result = await requestLoan(
        {
          amount: attempt.amount,
          installments: attempt.installments,
        },
        attempt.idempotencyKey,
      )
      createdLoanId.value = result.loan.id
      attempt = { ...attempt, createdLoanId: result.loan.id }
      pendingAttempt.value = attempt
      writeLoanRequestAttempt(attempt)
    }

    const navigationFailure = await router.push({
      name: 'loan-details',
      params: { id: createdLoanId.value },
    })

    if (isNavigationFailure(navigationFailure)) {
      throw new Error('Não foi possível abrir os detalhes da solicitação.')
    }

    clearLoanRequestAttempt(currentUserId)
    pendingAttempt.value = null
  } catch (requestError) {
    if (
      requestError instanceof ApiClientError &&
      requestError.status !== undefined &&
      requestError.status >= 400 &&
      requestError.status < 500
    ) {
      clearLoanRequestAttempt(currentUserId)
      pendingAttempt.value = null
      idempotencyKey.value = null
    }

    error.value = createdLoanId.value
      ? 'A solicitação foi registrada, mas não foi possível abrir os detalhes. Tente continuar novamente.'
      : requestError instanceof Error
        ? requestError.message
        : 'Não foi possível solicitar.'
  } finally {
    requesting.value = false
  }
}

onMounted(() => {
  if (pendingAttempt.value) {
    void simulate()
  }
})
</script>

<template>
  <AppShell
    title="Simular empréstimo"
    subtitle="Ajuste valor e prazo para entender as condições e a análise antes de solicitar."
  >
    <div class="split-layout">
      <section class="panel simulation-form">
        <div class="panel-heading">
          <span class="panel-icon"><Calculator :size="20" aria-hidden="true" /></span>
          <div>
            <span class="eyebrow">Condições</span>
            <h2>Monte sua proposta</h2>
          </div>
        </div>

        <form class="form-grid" @submit.prevent="simulate">
          <label for="simulation-amount">
            Valor solicitado
            <span class="currency-input">
              <span aria-hidden="true">R$</span>
              <input
                id="simulation-amount"
                v-model.number="amount"
                data-cy="amount-input"
                type="number"
                min="100"
                max="1000000"
                step="100"
                :disabled="loading || requesting || resumingAttempt"
                :aria-invalid="!Number.isFinite(amount) || amount < 100 || amount > 1000000"
              />
            </span>
            <small class="field-hint">Escolha um valor entre R$ 100 e R$ 1.000.000.</small>
          </label>

          <div class="form-field">
            <label for="simulation-installments">Parcelas</label>
            <input
              id="simulation-installments"
              v-model.number="installments"
              data-cy="installments-input"
              type="number"
              min="1"
              max="36"
              :disabled="loading || requesting || resumingAttempt"
              :aria-invalid="
                !Number.isInteger(installments) || installments < 1 || installments > 36
              "
            />
            <small class="field-hint">Escolha entre 1 e 36 parcelas.</small>
            <div class="installment-presets" role="group" aria-label="Prazos sugeridos">
              <button
                v-for="preset in installmentPresets"
                :key="preset"
                type="button"
                :disabled="loading || requesting || resumingAttempt"
                :aria-pressed="installments === preset"
                :class="{ active: installments === preset }"
                @click="installments = preset"
              >
                {{ preset }}x
              </button>
            </div>
          </div>

          <button class="button button--primary" type="submit" :disabled="!canSimulate">
            {{
              loading
                ? resumingAttempt
                  ? 'Retomando…'
                  : 'Simulando…'
                : resumingAttempt
                  ? 'Retomar tentativa'
                  : 'Simular condições'
            }}
            <ArrowRight v-if="!loading" :size="17" aria-hidden="true" />
          </button>
        </form>

        <p v-if="error" class="form-error" role="alert">{{ error }}</p>

        <aside v-if="resumingAttempt" class="policy-note" role="status">
          <Info :size="17" aria-hidden="true" />
          <p>
            Uma tentativa anterior está sendo retomada com a mesma identificação para evitar um
            contrato duplicado.
          </p>
        </aside>

        <aside class="policy-note">
          <Info :size="17" aria-hidden="true" />
          <p>Acréscimo fixo de 5% sobre o valor solicitado neste ambiente.</p>
        </aside>

        <ul class="criteria-list" aria-label="Critérios da análise automática">
          <li><Check :size="15" aria-hidden="true" /> Valor de até R$ 5.000</li>
          <li><Check :size="15" aria-hidden="true" /> Score a partir de 650</li>
          <li><Check :size="15" aria-hidden="true" /> Parcela em até 30% da renda</li>
        </ul>
      </section>

      <section class="panel panel--dark simulation-result" aria-live="polite">
        <template v-if="simulation">
          <div class="result-header">
            <div>
              <span class="eyebrow">Resultado da simulação</span>
              <h2>
                <span class="figure">{{ formatCurrency(simulation.installmentValue) }}</span>
                <small>/ mês</small>
              </h2>
            </div>
            <StatusBadge :status="simulation.decision.status" />
          </div>

          <dl class="metric-list">
            <div>
              <dt>Valor solicitado</dt>
              <dd class="figure">{{ formatCurrency(simulation.amount) }}</dd>
            </div>
            <div>
              <dt>Prazo</dt>
              <dd class="figure">{{ simulation.installments }} parcelas</dd>
            </div>
            <div>
              <dt>Total a pagar</dt>
              <dd class="figure">{{ formatCurrency(simulation.totalPayable) }}</dd>
            </div>
            <div>
              <dt>Acréscimo total</dt>
              <dd class="figure">{{ formatPercent(simulation.interestRate) }}</dd>
            </div>
            <div>
              <dt>Comprometimento</dt>
              <dd class="figure">
                {{ formatPercent(simulation.decision.incomeCommitment, true) }}
              </dd>
            </div>
          </dl>

          <div class="decision-summary">
            <ShieldCheck :size="20" aria-hidden="true" />
            <div>
              <strong>Leitura da política</strong>
              <p>{{ formatDecisionReason(simulation.decision.reason) }}</p>
            </div>
          </div>

          <div class="result-action">
            <p>
              Ao continuar, esta simulação será registrada como solicitação e seguirá a política de
              crédito.
            </p>
            <button
              class="button button--primary"
              type="button"
              :disabled="requesting"
              @click="createLoan"
            >
              {{
                requesting
                  ? 'Enviando solicitação…'
                  : createdLoanId
                    ? 'Abrir detalhes'
                    : resumingAttempt
                      ? 'Continuar solicitação'
                      : 'Solicitar agora'
              }}
              <ArrowRight v-if="!requesting" :size="17" aria-hidden="true" />
            </button>
          </div>
        </template>

        <div v-else class="simulation-placeholder">
          <span><Calculator :size="24" aria-hidden="true" /></span>
          <div>
            <h2>Seu resultado aparece aqui</h2>
            <p>
              Preencha as condições ao lado para ver parcela, valor total e leitura da política de
              crédito.
            </p>
          </div>
        </div>
      </section>
    </div>
  </AppShell>
</template>

<style scoped>
.panel-heading {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-border);
}

.panel-heading > div {
  display: grid;
  gap: var(--space-1);
}

.panel-icon,
.simulation-placeholder > span {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
}

.policy-note,
.decision-summary {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.form-field {
  display: grid;
  gap: var(--space-2);
}

.form-field > label {
  color: var(--color-text-soft);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.currency-input {
  position: relative;
  display: block;
}

.currency-input > span {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: var(--space-3);
  color: var(--color-text-muted);
  transform: translateY(-50%);
  font-size: var(--font-size-xs);
  font-weight: 750;
}

.currency-input input {
  padding-left: 2.7rem;
}

.installment-presets {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-1);
  margin-top: var(--space-1);
}

.installment-presets button {
  min-height: 34px;
  color: var(--color-text-muted);
  background: var(--color-canvas-soft);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xs);
  font-size: var(--font-size-xs);
  font-weight: 720;
  cursor: pointer;
}

.installment-presets button:hover:not(:disabled) {
  color: var(--color-text);
  border-color: var(--color-border-strong);
}

.installment-presets button.active {
  color: var(--color-accent-ink);
  background: var(--color-accent);
  border-color: var(--color-accent);
}

.installment-presets button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.policy-note {
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.policy-note svg {
  color: var(--color-info);
}

.policy-note p,
.criteria-list {
  font-size: var(--font-size-xs);
}

.criteria-list {
  display: grid;
  gap: var(--space-2);
  color: var(--color-text-muted);
  margin: 0;
  padding: 0;
  list-style: none;
}

.criteria-list li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.criteria-list svg {
  color: var(--color-accent);
}

.simulation-result {
  min-height: 520px;
}

.result-header h2 {
  margin-top: var(--space-2);
  font-size: clamp(2.2rem, 5vw, 4rem);
}

.result-header h2 small {
  color: var(--color-text-muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  font-weight: 500;
  letter-spacing: 0;
}

.decision-summary {
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
  padding: var(--space-4);
}

.decision-summary > div {
  display: grid;
  gap: var(--space-1);
}

.decision-summary strong {
  color: var(--color-text);
  font-size: var(--font-size-sm);
}

.decision-summary p,
.result-action p {
  font-size: var(--font-size-sm);
}

.result-action {
  display: grid;
  gap: var(--space-3);
  margin-top: auto;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}

.simulation-placeholder {
  min-height: 430px;
  display: grid;
  place-items: center;
  align-content: center;
  gap: var(--space-4);
  text-align: center;
}

.simulation-placeholder > div {
  display: grid;
  gap: var(--space-2);
}

.simulation-placeholder p {
  max-width: 42ch;
}
</style>
