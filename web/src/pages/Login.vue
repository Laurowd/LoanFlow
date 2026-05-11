<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth-store'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

const canSubmit = computed(() => email.value.includes('@') && password.value.length >= 6 && !loading.value)

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = ''

  try {
    const session = await auth.login({ email: email.value, password: password.value })
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : undefined
    const fallback = session.user.role === 'admin' ? { name: 'admin-dashboard' } : { name: 'user-dashboard' }
    await router.push(redirect ?? fallback)
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível entrar.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth-screen">
    <section class="auth-panel auth-panel--intro">
      <span class="eyebrow">LoanFlow</span>
      <h1>Crédito pessoal com análise híbrida.</h1>
      <p>
        Simule, solicite, acompanhe parcelas e revise propostas com uma experiência full stack pensada para portfólio.
      </p>
      <div class="auth-proof">
        <strong>5%</strong>
        <span>taxa fixa demonstrativa com aprovação automática por regra de score e renda.</span>
      </div>
    </section>

    <section class="auth-panel">
      <div class="auth-heading">
        <span class="eyebrow">Acesso</span>
        <h2>Entrar na conta</h2>
        <p>Use um cliente ou admin cadastrado na API.</p>
      </div>

      <form class="form-grid" @submit.prevent="submit">
        <label>
          E-mail
          <input v-model="email" type="email" autocomplete="email" placeholder="lauro@email.com" />
        </label>
        <label>
          Senha
          <input v-model="password" type="password" autocomplete="current-password" placeholder="mínimo 6 caracteres" />
        </label>

        <p v-if="error" class="form-error">{{ error }}</p>

        <button class="button button--primary" type="submit" :disabled="!canSubmit">
          {{ loading ? 'Entrando' : 'Entrar' }}
        </button>
      </form>

      <p class="auth-switch">
        Ainda não tem conta?
        <RouterLink :to="{ name: 'register' }">Criar cadastro</RouterLink>
      </p>
    </section>
  </main>
</template>
