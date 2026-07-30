<script setup lang="ts">
import { ArrowRight, Eye, EyeOff } from '@lucide/vue'
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthLayout from '../components/AuthLayout.vue'
import { isAmbiguousRequestError } from '../services/api'
import { register, type LoginPayload, type RegisterPayload } from '../services/auth-service'
import { formatCpf, onlyDigits } from '../shared/formatters'
import { useAuthStore } from '../stores/auth-store'

const auth = useAuthStore()
const router = useRouter()

const name = ref('')
const email = ref('')
const password = ref('')
const cpf = ref('')
const monthlyIncome = ref<number | string>(4200)
const creditScore = ref<number | string>(690)
const loading = ref(false)
const error = ref('')
const showPassword = ref(false)
const pendingLoginCredentials = ref<Readonly<LoginPayload> | null>(null)
const registrationUncertain = ref(false)

const monthlyIncomeValue = computed(() => Number(monthlyIncome.value))
const creditScoreValue = computed(() => Number(creditScore.value))
const monthlyIncomeHasValidCents = computed(() => {
  const cents = monthlyIncomeValue.value * 100
  return Number.isFinite(cents) && Math.abs(cents - Math.round(cents)) < 1e-7
})
const cpfDigits = computed(() => onlyDigits(cpf.value))
const emailIsValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
const registrationIsValid = computed(
  () =>
    name.value.trim().length >= 3 &&
    name.value.trim().length <= 120 &&
    emailIsValid.value &&
    email.value.trim().length <= 254 &&
    password.value.length >= 6 &&
    password.value.length <= 72 &&
    cpfDigits.value.length === 11 &&
    Number.isFinite(monthlyIncomeValue.value) &&
    monthlyIncomeValue.value > 0 &&
    monthlyIncomeValue.value <= 10_000_000 &&
    monthlyIncomeHasValidCents.value &&
    Number.isFinite(creditScoreValue.value) &&
    Number.isInteger(creditScoreValue.value) &&
    creditScoreValue.value > 0 &&
    creditScoreValue.value <= 1000,
)
const canSubmit = computed(
  () => !loading.value && (Boolean(pendingLoginCredentials.value) || registrationIsValid.value),
)
const formLocked = computed(() => loading.value || Boolean(pendingLoginCredentials.value))
const submitLabel = computed(() => {
  if (loading.value) {
    return pendingLoginCredentials.value ? 'Entrando…' : 'Criando conta…'
  }

  if (registrationUncertain.value) {
    return 'Verificar cadastro e entrar'
  }

  return pendingLoginCredentials.value ? 'Tentar entrar novamente' : 'Criar e entrar'
})

function updateCpf(event: Event) {
  const input = event.target as HTMLInputElement
  cpf.value = formatCpf(input.value)
  error.value = ''
}

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = ''

  try {
    let credentials = pendingLoginCredentials.value

    if (!credentials) {
      const registrationPayload: Readonly<RegisterPayload> = Object.freeze({
        name: name.value.trim(),
        email: email.value.trim(),
        password: password.value,
        cpf: cpfDigits.value,
        monthlyIncome: monthlyIncomeValue.value,
        creditScore: creditScoreValue.value,
      })
      const credentialsSnapshot: Readonly<LoginPayload> = Object.freeze({
        email: registrationPayload.email,
        password: registrationPayload.password,
      })

      try {
        await register(registrationPayload)
      } catch (requestError) {
        if (isAmbiguousRequestError(requestError)) {
          pendingLoginCredentials.value = credentialsSnapshot
          registrationUncertain.value = true
        }

        throw requestError
      }

      pendingLoginCredentials.value = credentialsSnapshot
      registrationUncertain.value = false
      credentials = credentialsSnapshot
    }

    const session = await auth.login(credentials)
    await router.push(
      session.user.role === 'admin' ? { name: 'admin-dashboard' } : { name: 'user-dashboard' },
    )
  } catch (requestError) {
    const message =
      requestError instanceof Error ? requestError.message : 'Não foi possível concluir a operação.'

    if (registrationUncertain.value) {
      error.value = `Não foi possível confirmar se a conta foi criada. ${message} Verifique o cadastro antes de reenviá-lo.`
    } else {
      error.value = pendingLoginCredentials.value
        ? `Sua conta foi criada, mas não foi possível entrar automaticamente. ${message} Tente entrar novamente.`
        : message
    }
  } finally {
    loading.value = false
  }
}

function restartRegistration() {
  pendingLoginCredentials.value = null
  registrationUncertain.value = false
  error.value = ''
}
</script>

<template>
  <AuthLayout
    eyebrow="Cadastro guiado"
    title="Seu perfil abre a jornada de crédito."
    description="Renda e score simulados orientam quando uma proposta segue automaticamente ou precisa de revisão."
  >
    <div class="auth-heading">
      <span class="eyebrow">Nova conta</span>
      <h2>Criar perfil de cliente</h2>
      <p>Preencha seus dados para entrar diretamente no painel.</p>
    </div>

    <form class="registration-form" novalidate @submit.prevent="submit">
      <fieldset :disabled="formLocked">
        <legend>Identificação</legend>
        <div class="form-grid form-grid--two">
          <label class="field-span" for="register-name">
            Nome completo
            <input
              id="register-name"
              v-model="name"
              name="name"
              data-cy="name-input"
              type="text"
              autocomplete="name"
              placeholder="Como você quer ser chamado"
              maxlength="120"
              required
              aria-describedby="register-name-hint"
              :aria-invalid="Boolean(name && name.trim().length < 3)"
              @input="error = ''"
            />
            <small id="register-name-hint" class="field-hint">Use pelo menos 3 caracteres.</small>
          </label>

          <label for="register-email">
            E-mail
            <input
              id="register-email"
              v-model="email"
              name="email"
              data-cy="email-input"
              type="email"
              autocomplete="email"
              placeholder="voce@email.com"
              maxlength="254"
              required
              aria-describedby="register-email-hint"
              :aria-invalid="Boolean(email && !email.includes('@'))"
              @input="error = ''"
            />
            <small id="register-email-hint" class="field-hint">Será usado para entrar.</small>
          </label>

          <label for="register-password">
            Senha
            <span class="input-with-action">
              <input
                id="register-password"
                v-model="password"
                name="password"
                data-cy="password-input"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="Mínimo de 6 caracteres"
                maxlength="72"
                required
                aria-describedby="register-password-hint"
                :aria-invalid="Boolean(password && password.length < 6)"
                @input="error = ''"
              />
              <button
                class="password-toggle"
                type="button"
                :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" :size="18" aria-hidden="true" />
                <Eye v-else :size="18" aria-hidden="true" />
              </button>
            </span>
            <small id="register-password-hint" class="field-hint"
              >Use pelo menos 6 caracteres.</small
            >
          </label>

          <label class="field-span" for="register-cpf">
            CPF
            <input
              id="register-cpf"
              v-model="cpf"
              name="cpf"
              data-cy="cpf-input"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              placeholder="000.000.000-00"
              maxlength="14"
              required
              aria-describedby="register-cpf-hint"
              :aria-invalid="Boolean(cpf && cpfDigits.length !== 11)"
              @input="updateCpf"
            />
            <small id="register-cpf-hint" class="field-hint"
              >Digite os 11 números; a máscara é aplicada automaticamente.</small
            >
          </label>
        </div>
      </fieldset>

      <fieldset :disabled="formLocked">
        <legend>Perfil financeiro simulado</legend>
        <div class="form-grid form-grid--two">
          <label for="register-income">
            Renda mensal
            <span class="currency-input">
              <span aria-hidden="true">R$</span>
              <input
                id="register-income"
                v-model.number="monthlyIncome"
                name="monthlyIncome"
                data-cy="monthly-income-input"
                type="number"
                min="0.01"
                max="10000000"
                step="0.01"
                required
                aria-describedby="register-income-hint"
                :aria-invalid="
                  !Number.isFinite(monthlyIncomeValue) ||
                  monthlyIncomeValue <= 0 ||
                  monthlyIncomeValue > 10000000 ||
                  !monthlyIncomeHasValidCents
                "
                @input="error = ''"
              />
            </span>
            <small id="register-income-hint" class="field-hint"
              >Usada no cálculo de comprometimento.</small
            >
          </label>

          <label for="register-score">
            Score de crédito
            <input
              id="register-score"
              v-model.number="creditScore"
              name="creditScore"
              data-cy="credit-score-input"
              type="number"
              min="1"
              max="1000"
              step="1"
              required
              aria-describedby="register-score-hint"
              :aria-invalid="
                !Number.isInteger(creditScoreValue) ||
                creditScoreValue <= 0 ||
                creditScoreValue > 1000
              "
              @input="error = ''"
            />
            <small id="register-score-hint" class="field-hint"
              >Valor simulado entre 1 e 1000.</small
            >
          </label>
        </div>
      </fieldset>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <button class="button button--primary auth-submit" type="submit" :disabled="!canSubmit">
        {{ submitLabel }}
        <ArrowRight v-if="!loading" :size="18" aria-hidden="true" />
      </button>
      <button
        v-if="registrationUncertain"
        class="button button--quiet auth-submit"
        type="button"
        :disabled="loading"
        @click="restartRegistration"
      >
        Revisar e reenviar cadastro
      </button>
    </form>

    <p class="auth-switch">
      Já tem conta?
      <RouterLink :to="{ name: 'login' }">Entrar</RouterLink>
    </p>
  </AuthLayout>
</template>

<style scoped>
.auth-heading {
  display: grid;
  gap: var(--space-2);
}

.auth-heading h2 {
  font-size: clamp(1.8rem, 3vw, 2.45rem);
}

.registration-form {
  display: grid;
  gap: var(--space-5);
}

fieldset {
  min-width: 0;
  display: grid;
  gap: var(--space-4);
  margin: 0;
  border: 0;
  border-top: 1px solid var(--color-border);
  padding: var(--space-4) 0 0;
}

legend {
  color: var(--color-text);
  padding: 0 var(--space-3) 0 0;
  font-family: var(--font-display);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.demo-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.demo-note svg {
  color: var(--color-info);
}

.auth-submit {
  width: 100%;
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

.auth-switch {
  font-size: var(--font-size-sm);
}

.auth-switch a {
  color: var(--color-accent);
  font-weight: 750;
}
</style>
