<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth-store'

const props = defineProps<{
  title: string
  subtitle?: string
  section?: 'client' | 'admin'
}>()

const auth = useAuthStore()
const router = useRouter()

const navLinks = computed(() => {
  const clientLinks = [
    { label: 'Painel', to: { name: 'user-dashboard' } },
    { label: 'Simular', to: { name: 'loan-simulation' } },
    { label: 'Empréstimos', to: { name: 'my-loans' } },
  ]

  const adminLinks = [
    { label: 'Operação', to: { name: 'admin-dashboard' } },
    { label: 'Revisões', to: { name: 'admin-loans' } },
  ]

  return props.section === 'admin' ? adminLinks : clientLinks
})

function logout() {
  auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar" aria-label="Navegação principal">
      <div class="brand-lockup">
        <div class="brand-mark">LF</div>
        <div>
          <strong>LoanFlow</strong>
          <span>{{ section === 'admin' ? 'Mesa de crédito' : 'Conta digital' }}</span>
        </div>
      </div>

      <nav class="sidebar-nav">
        <RouterLink v-for="item in navLinks" :key="item.label" :to="item.to">
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <div class="profile-chip">
          <span>{{ auth.user?.name?.slice(0, 1).toUpperCase() ?? 'L' }}</span>
          <div>
            <strong>{{ auth.user?.name ?? 'Visitante' }}</strong>
            <small>{{ auth.user?.role === 'admin' ? 'Administrador' : 'Cliente' }}</small>
          </div>
        </div>
        <button class="button button--ghost button--full" type="button" @click="logout">Sair</button>
      </div>
    </aside>

    <main class="workspace">
      <header class="workspace-header">
        <div>
          <span class="eyebrow">{{ section === 'admin' ? 'Backoffice' : 'Crédito pessoal' }}</span>
          <h1>{{ title }}</h1>
          <p v-if="subtitle">{{ subtitle }}</p>
        </div>
        <RouterLink
          v-if="auth.user?.role === 'admin'"
          class="button button--quiet"
          :to="{ name: section === 'admin' ? 'user-dashboard' : 'admin-dashboard' }"
        >
          {{ section === 'admin' ? 'Ver cliente' : 'Ver admin' }}
        </RouterLink>
      </header>

      <section class="workspace-content">
        <slot />
      </section>
    </main>
  </div>
</template>
