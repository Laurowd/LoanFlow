<script setup lang="ts">
import { ArrowRight, Eye, EyeOff, Info, ShieldCheck, UserRound } from '@lucide/vue'
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthLayout from '../components/AuthLayout.vue'
import { demoAccess } from '../config/demo-access'
import type { LoginPayload, UserRole } from '../services/auth-service'
import { formatCurrency } from '../shared/formatters'
import { useAuthStore } from '../stores/auth-store'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const loading = ref(false)
const demoLoading = ref<UserRole | null>(null)
const error = ref('')
const showPassword = ref(false)

const heroInstallments = 8
const heroAmount = ref(3500)
const heroInstallmentValue = computed(() => (heroAmount.value * 1.05) / heroInstallments)

const authenticating = computed(() => loading.value || demoLoading.value !== null)
const canSubmit = computed(
  () =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) &&
    email.value.trim().length <= 254 &&
    password.value.length >= 6 &&
    password.value.length <= 72 &&
    !authenticating.value,
)

async function authenticate(credentials: LoginPayload) {
  const session = await auth.login(credentials)
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : undefined
  const fallback =
    session.user.role === 'admin' ? { name: 'admin-dashboard' } : { name: 'user-dashboard' }
  await router.push(redirect ?? fallback)
}

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = ''

  try {
    await authenticate({ email: email.value.trim(), password: password.value })
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível entrar.'
  } finally {
    loading.value = false
  }
}

async function enterDemo(role: UserRole) {
  if (!demoAccess.enabled || authenticating.value) {
    return
  }

  const credentials = demoAccess.credentials[role]
  demoLoading.value = role
  error.value = ''
  email.value = credentials.email
  password.value = credentials.password

  try {
    await authenticate(credentials)
  } catch (requestError) {
    error.value =
      requestError instanceof Error
        ? requestError.message
        : 'Não foi possível acessar a demonstração.'
  } finally {
    demoLoading.value = null
  }
}
</script>

<template>
  <AuthLayout
    eyebrow="Crédito pessoal, sem ruído"
    title="Decisões claras. Crédito em movimento."
    description="Simule condições, solicite crédito e acompanhe cada etapa em uma experiência direta e transparente."
  >
    <template #story>
      <div class="hero-simulator" aria-label="Simulação rápida de parcela">
        <span class="hero-simulator__label">Simule ao vivo</span>
        <div class="hero-simulator__row">
          <label for="hero-amount">Quero simular</label>
          <output for="hero-amount" class="figure">{{ formatCurrency(heroAmount) }}</output>
        </div>
        <input
          id="hero-amount"
          v-model.number="heroAmount"
          class="hero-simulator__range"
          type="range"
          min="200"
          max="5000"
          step="100"
        />
        <div class="hero-simulator__result">
          <span>Parcela estimada em {{ heroInstallments }}x</span>
          <strong class="figure">{{ formatCurrency(heroInstallmentValue) }}</strong>
        </div>
      </div>
    </template>

    <div class="auth-heading">
      <span class="eyebrow">Acesso seguro</span>
      <h2>Entrar na conta</h2>
      <p>Acesse com suas credenciais de cliente ou administrador.</p>
    </div>

    <form class="form-grid" novalidate @submit.prevent="submit">
      <label for="login-email">
        E-mail
        <input
          id="login-email"
          v-model="email"
          name="email"
          data-cy="email-input"
          type="email"
          maxlength="254"
          autocomplete="email"
          placeholder="voce@email.com"
          required
          :disabled="authenticating"
          aria-describedby="login-email-hint"
          :aria-invalid="Boolean(email && !email.includes('@'))"
          @input="error = ''"
        />
        <small id="login-email-hint" class="field-hint">Informe seu e-mail de acesso.</small>
      </label>

      <label for="login-password">
        Senha
        <span class="input-with-action">
          <input
            id="login-password"
            v-model="password"
            name="password"
            data-cy="password-input"
            :type="showPassword ? 'text' : 'password'"
            maxlength="72"
            autocomplete="current-password"
            placeholder="Mínimo de 6 caracteres"
            required
            :disabled="authenticating"
            aria-describedby="login-password-hint"
            :aria-invalid="Boolean(password && password.length < 6)"
            @input="error = ''"
          />
          <button
            class="password-toggle"
            type="button"
            :disabled="authenticating"
            :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
            @click="showPassword = !showPassword"
          >
            <EyeOff v-if="showPassword" :size="18" aria-hidden="true" />
            <Eye v-else :size="18" aria-hidden="true" />
          </button>
        </span>
        <small id="login-password-hint" class="field-hint"
          >Use a senha cadastrada para sua conta.</small
        >
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <button class="button button--primary auth-submit" type="submit" :disabled="!canSubmit">
        {{ loading ? 'Entrando…' : 'Entrar' }}
        <ArrowRight v-if="!loading" :size="18" aria-hidden="true" />
      </button>
    </form>

    <section v-if="demoAccess.enabled" class="demo-access" aria-labelledby="demo-access-title">
      <div class="demo-access__heading">
        <span class="eyebrow">Explorar demonstração</span>
        <h3 id="demo-access-title">Acesse os dois ambientes</h3>
        <p>Acesso rápido com contas públicas e dados exclusivamente demonstrativos.</p>
      </div>
      <div class="demo-access__actions">
        <button
          class="button button--quiet demo-access__button"
          data-cy="demo-user-login"
          type="button"
          :disabled="authenticating"
          :aria-busy="demoLoading === 'user'"
          @click="enterDemo('user')"
        >
          <UserRound :size="18" aria-hidden="true" />
          {{ demoLoading === 'user' ? 'Entrando como cliente…' : 'Entrar como cliente demo' }}
        </button>
        <button
          class="button button--quiet demo-access__button"
          data-cy="demo-admin-login"
          type="button"
          :disabled="authenticating"
          :aria-busy="demoLoading === 'admin'"
          @click="enterDemo('admin')"
        >
          <ShieldCheck :size="18" aria-hidden="true" />
          {{
            demoLoading === 'admin'
              ? 'Entrando como administrador…'
              : 'Entrar como administrador demo'
          }}
        </button>
      </div>
    </section>

    <p class="auth-switch">
      Ainda não tem conta?
      <RouterLink :to="{ name: 'register' }">Criar cadastro</RouterLink>
    </p>

    <aside class="support-note">
      <Info :size="17" aria-hidden="true" />
      <span>Se o acesso falhar temporariamente, aguarde alguns instantes e tente novamente.</span>
    </aside>
  </AuthLayout>
</template>

<style scoped>
.auth-heading {
  display: grid;
  gap: var(--space-2);
}

.auth-heading h2 {
  font-size: clamp(2rem, 4vw, 2.8rem);
}

.auth-submit {
  width: 100%;
  margin-top: var(--space-1);
}

.auth-switch {
  font-size: var(--font-size-sm);
}

.auth-switch a {
  color: var(--color-accent);
  font-weight: 750;
}

.demo-access {
  display: grid;
  gap: var(--space-4);
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-5);
}

.demo-access__heading {
  display: grid;
  gap: var(--space-2);
}

.demo-access__heading h3 {
  font-size: 1rem;
}

.demo-access__heading p {
  font-size: var(--font-size-xs);
}

.demo-access__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.demo-access__button {
  min-height: 48px;
  justify-content: flex-start;
  color: var(--color-text-soft);
  text-align: left;
  line-height: 1.25;
}

.demo-access__button svg {
  color: var(--color-accent);
}

.support-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  color: var(--color-text-muted);
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-4);
  font-size: var(--font-size-xs);
  line-height: 1.5;
}

.support-note svg {
  color: var(--color-info);
}

.hero-simulator {
  position: absolute;
  right: clamp(var(--space-5), 5vw, var(--space-8));
  bottom: clamp(4.5rem, 9vh, 6.5rem);
  width: min(250px, 34%);
  display: grid;
  gap: var(--space-2);
  background: rgba(11, 14, 13, 0.72);
  border: 1px solid var(--color-border-strong);
  padding: var(--space-3);
  backdrop-filter: blur(10px);
}

.hero-simulator__label {
  color: var(--color-accent);
  font-size: var(--font-size-xs);
  font-weight: 760;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.hero-simulator__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.hero-simulator__row label {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
}

.hero-simulator__row output {
  color: var(--color-text);
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.hero-simulator__range {
  width: 100%;
  min-height: auto;
  height: 4px;
  background: var(--color-surface-muted);
  border: 0;
  border-radius: 999px;
  padding: 0;
  appearance: none;
  cursor: pointer;
}

.hero-simulator__range:hover {
  border-color: transparent;
}

.hero-simulator__range:focus {
  background: var(--color-surface-muted);
  border-color: transparent;
  box-shadow: none;
}

.hero-simulator__range:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 3px;
}

.hero-simulator__range::-webkit-slider-thumb {
  width: 15px;
  height: 15px;
  appearance: none;
  background: var(--color-accent);
  border: 2px solid var(--color-accent-ink);
  border-radius: 50%;
  cursor: pointer;
}

.hero-simulator__range::-moz-range-thumb {
  width: 15px;
  height: 15px;
  background: var(--color-accent);
  border: 2px solid var(--color-accent-ink);
  border-radius: 50%;
  cursor: pointer;
}

.hero-simulator__result {
  display: grid;
  gap: var(--space-1);
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-2);
}

.hero-simulator__result span {
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  line-height: 1.5;
}

.hero-simulator__result strong {
  color: var(--color-warning);
  font-size: 2.15rem;
  line-height: 1;
}

@media (max-width: 520px) {
  .demo-access__actions {
    grid-template-columns: 1fr;
  }

  .hero-simulator {
    position: static;
    width: 100%;
    margin-top: var(--space-5);
  }
}

@media (min-width: 521px) and (max-width: 1100px) {
  .hero-simulator {
    position: static;
    width: min(100%, 320px);
    margin-top: var(--space-5);
  }
}

@media (min-width: 1101px) and (max-height: 800px) {
  .hero-simulator {
    right: var(--space-7);
    bottom: 4rem;
    width: 230px;
  }
}
</style>
