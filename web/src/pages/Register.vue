<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { register, type UserRole } from '../services/auth-service'
import { useAuthStore } from '../stores/auth-store'

const auth = useAuthStore()
const router = useRouter()

const name = ref('')
const email = ref('')
const password = ref('')
const cpf = ref('')
const monthlyIncome = ref(4200)
const creditScore = ref(690)
const role = ref<UserRole>('user')
const loading = ref(false)
const error = ref('')

const canSubmit = computed(
  () =>
    name.value.trim().length >= 3 &&
    email.value.includes('@') &&
    password.value.length >= 6 &&
    cpf.value.trim().length >= 11 &&
    monthlyIncome.value > 0 &&
    creditScore.value > 0 &&
    !loading.value,
)

async function submit() {
  if (!canSubmit.value) {
    return
  }

  loading.value = true
  error.value = ''

  try {
    await register({
      name: name.value,
      email: email.value,
      password: password.value,
      cpf: cpf.value,
      monthlyIncome: monthlyIncome.value,
      creditScore: creditScore.value,
      role: role.value,
    })

    const session = await auth.login({ email: email.value, password: password.value })
    await router.push(session.user.role === 'admin' ? { name: 'admin-dashboard' } : { name: 'user-dashboard' })
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível criar a conta.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth-screen">
    <section class="auth-panel auth-panel--intro">
      <span class="eyebrow">Cadastro guiado</span>
      <h1>Crie perfis para testar os dois lados do produto.</h1>
      <p>
        O score, a renda mensal e o valor das parcelas alimentam a decisão automática ou enviam a proposta para revisão.
      </p>
    </section>

    <section class="auth-panel">
      <div class="auth-heading">
        <span class="eyebrow">Nova conta</span>
        <h2>Dados do perfil</h2>
      </div>

      <form class="form-grid form-grid--two" @submit.prevent="submit">
        <label class="field-span">
          Nome
          <input v-model="name" type="text" autocomplete="name" placeholder="Lauro" />
        </label>
        <label>
          E-mail
          <input v-model="email" type="email" autocomplete="email" placeholder="lauro@email.com" />
        </label>
        <label>
          Senha
          <input v-model="password" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres" />
        </label>
        <label>
          CPF
          <input v-model="cpf" type="text" inputmode="numeric" placeholder="00000000000" />
        </label>
        <label>
          Renda mensal
          <input v-model.number="monthlyIncome" type="number" min="1" step="100" />
        </label>
        <label>
          Score
          <input v-model.number="creditScore" type="number" min="1" max="1000" step="10" />
        </label>

        <div class="field-span segmented-control" role="radiogroup" aria-label="Tipo de conta">
          <button type="button" :class="{ active: role === 'user' }" @click="role = 'user'">Cliente</button>
          <button type="button" :class="{ active: role === 'admin' }" @click="role = 'admin'">Admin</button>
        </div>

        <p v-if="error" class="form-error field-span">{{ error }}</p>

        <button class="button button--primary field-span" type="submit" :disabled="!canSubmit">
          {{ loading ? 'Criando' : 'Criar e entrar' }}
        </button>
      </form>

      <p class="auth-switch">
        Já tem conta?
        <RouterLink :to="{ name: 'login' }">Entrar</RouterLink>
      </p>
    </section>
  </main>
</template>
