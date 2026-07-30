<script setup lang="ts">
import {
  Calculator,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth-store'
import LoanFlowMark from './LoanFlowMark.vue'
import PageHeader from './PageHeader.vue'

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    section?: 'client' | 'admin'
  }>(),
  {
    section: 'client',
  },
)

interface NavigationItem {
  label: string
  to: { name: string }
  activeNames: string[]
  icon: Component
}

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const drawerOpen = ref(false)
const mobileViewport = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)
const sidebar = ref<HTMLElement | null>(null)
const sidebarCloseButton = ref<HTMLButtonElement | null>(null)
let previouslyFocused: HTMLElement | null = null
let mobileMediaQuery: MediaQueryList | null = null

const navLinks = computed<NavigationItem[]>(() => {
  const clientLinks: NavigationItem[] = [
    {
      label: 'Visão geral',
      to: { name: 'user-dashboard' },
      activeNames: ['user-dashboard'],
      icon: LayoutDashboard,
    },
    {
      label: 'Simular crédito',
      to: { name: 'loan-simulation' },
      activeNames: ['loan-simulation'],
      icon: Calculator,
    },
    {
      label: 'Meus empréstimos',
      to: { name: 'my-loans' },
      activeNames: ['my-loans', 'loan-details'],
      icon: FileText,
    },
  ]

  const adminLinks: NavigationItem[] = [
    {
      label: 'Visão da operação',
      to: { name: 'admin-dashboard' },
      activeNames: ['admin-dashboard'],
      icon: LayoutDashboard,
    },
    {
      label: 'Fila de propostas',
      to: { name: 'admin-loans' },
      activeNames: ['admin-loans', 'admin-loan-review'],
      icon: ClipboardCheck,
    },
  ]

  return props.section === 'admin' ? adminLinks : clientLinks
})

const homeRoute = computed(() => ({
  name: props.section === 'admin' ? 'admin-dashboard' : 'user-dashboard',
}))
const pageEyebrow = computed(() =>
  props.section === 'admin' ? 'Operação de crédito' : 'Área do cliente',
)
const sectionLabel = computed(() =>
  props.section === 'admin' ? 'Mesa de crédito' : 'Conta de crédito',
)

watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false
  },
)

watch(drawerOpen, async (open) => {
  if (open) {
    previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : menuButton.value
    await nextTick()
    sidebarCloseButton.value?.focus()
    return
  }

  await nextTick()

  if (previouslyFocused?.isConnected) {
    previouslyFocused.focus()
  }

  previouslyFocused = null
})

function openDrawer() {
  drawerOpen.value = true
}

function closeDrawer() {
  drawerOpen.value = false
}

function drawerFocusableElements() {
  if (!sidebar.value) {
    return []
  }

  return Array.from(
    sidebar.value.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => element.offsetParent !== null)
}

function handleEscape(event: KeyboardEvent) {
  if (!drawerOpen.value) {
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    closeDrawer()
    return
  }

  if (event.key !== 'Tab') {
    return
  }

  const focusable = drawerFocusableElements()

  if (!focusable.length) {
    event.preventDefault()
    return
  }

  const first = focusable[0]
  const last = focusable[focusable.length - 1]

  if (!sidebar.value?.contains(document.activeElement)) {
    event.preventDefault()
    first.focus()
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function updateMobileViewport(event: MediaQueryListEvent) {
  mobileViewport.value = event.matches

  if (!event.matches) {
    closeDrawer()
  }
}

function logout() {
  auth.logout()
  closeDrawer()
  router.push({ name: 'login' })
}

onMounted(() => {
  mobileMediaQuery = window.matchMedia('(max-width: 1023px)')
  mobileViewport.value = mobileMediaQuery.matches
  mobileMediaQuery.addEventListener('change', updateMobileViewport)
  window.addEventListener('keydown', handleEscape)
})
onBeforeUnmount(() => {
  mobileMediaQuery?.removeEventListener('change', updateMobileViewport)
  window.removeEventListener('keydown', handleEscape)
})
</script>

<template>
  <div class="app-shell">
    <a class="skip-link" href="#main-content">Ir para o conteúdo</a>

    <header class="mobile-bar" :inert="drawerOpen">
      <button
        ref="menuButton"
        class="mobile-bar__menu"
        type="button"
        aria-label="Abrir menu principal"
        aria-controls="app-navigation"
        :aria-expanded="drawerOpen"
        @click="openDrawer"
      >
        <Menu :size="22" aria-hidden="true" />
      </button>
      <RouterLink class="mobile-brand" :to="homeRoute" aria-label="LoanFlow, ir para o painel">
        <LoanFlowMark :size="30" />
        <span>LoanFlow</span>
      </RouterLink>
      <span class="mobile-context">{{ section === 'admin' ? 'Admin' : 'Cliente' }}</span>
    </header>

    <Transition name="fade">
      <div v-if="drawerOpen" class="drawer-backdrop" aria-hidden="true" @click="closeDrawer" />
    </Transition>

    <aside
      id="app-navigation"
      ref="sidebar"
      class="sidebar"
      :class="{ 'sidebar--open': drawerOpen }"
      :inert="mobileViewport && !drawerOpen"
      :aria-hidden="mobileViewport && !drawerOpen ? 'true' : undefined"
      :role="mobileViewport && drawerOpen ? 'dialog' : undefined"
      :aria-modal="mobileViewport && drawerOpen ? 'true' : undefined"
      aria-label="Navegação principal"
    >
      <div class="sidebar__top">
        <RouterLink class="brand-lockup" :to="homeRoute" aria-label="LoanFlow, ir para o painel">
          <LoanFlowMark :size="38" />
          <span class="brand-copy">
            <strong>LoanFlow</strong>
            <small>{{ sectionLabel }}</small>
          </span>
        </RouterLink>
        <button
          ref="sidebarCloseButton"
          class="sidebar__close"
          type="button"
          aria-label="Fechar menu"
          @click="closeDrawer"
        >
          <X :size="22" aria-hidden="true" />
        </button>
      </div>

      <div class="sidebar__context">
        <ShieldCheck v-if="section === 'admin'" :size="17" aria-hidden="true" />
        <UserRound v-else :size="17" aria-hidden="true" />
        <span>{{ section === 'admin' ? 'Ambiente administrativo' : 'Ambiente do cliente' }}</span>
      </div>

      <nav class="sidebar-nav">
        <RouterLink
          v-for="item in navLinks"
          :key="item.label"
          :to="item.to"
          :class="{ 'router-link-active': item.activeNames.includes(String(route.name)) }"
          :aria-current="item.activeNames.includes(String(route.name)) ? 'page' : undefined"
        >
          <component :is="item.icon" :size="18" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>

      <div class="sidebar-footer">
        <div class="profile-chip">
          <span class="profile-chip__avatar" aria-hidden="true">{{
            auth.user?.name?.slice(0, 1).toUpperCase() ?? 'L'
          }}</span>
          <div>
            <strong>{{ auth.user?.name ?? 'Visitante' }}</strong>
            <small>{{ auth.user?.role === 'admin' ? 'Administrador' : 'Cliente' }}</small>
          </div>
        </div>
        <button class="sidebar-logout" type="button" @click="logout">
          <LogOut :size="18" aria-hidden="true" />
          <span>Sair da conta</span>
        </button>
      </div>
    </aside>

    <main id="main-content" class="workspace" tabindex="-1" :inert="drawerOpen">
      <div class="workspace__inner">
        <PageHeader :eyebrow="pageEyebrow" :title="title" :subtitle="subtitle">
          <template v-if="auth.user?.role === 'admin' && section === 'client'" #actions>
            <RouterLink class="button button--quiet" :to="{ name: 'admin-dashboard' }">
              <ShieldCheck :size="17" aria-hidden="true" />
              Ir para a operação
            </RouterLink>
          </template>
        </PageHeader>

        <section class="workspace-content">
          <slot />
        </section>
      </div>
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
}

.skip-link {
  position: fixed;
  z-index: 200;
  top: var(--space-3);
  left: var(--space-3);
  color: var(--color-accent-ink);
  background: var(--color-accent);
  border-radius: var(--radius-sm);
  padding: var(--space-3) var(--space-4);
  font-weight: 750;
  transform: translateY(-180%);
  transition: transform var(--transition-fast);
}

.skip-link:focus {
  transform: translateY(0);
}

.mobile-bar,
.drawer-backdrop {
  display: none;
}

.sidebar {
  position: fixed;
  z-index: 40;
  inset: 0 auto 0 0;
  width: var(--sidebar-width);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  background: var(--color-sidebar);
  border-right: 1px solid var(--color-border);
  padding: var(--space-5) var(--space-4);
  overflow-y: auto;
}

.sidebar__top,
.brand-lockup,
.profile-chip,
.sidebar__context,
.sidebar-logout {
  display: flex;
  align-items: center;
}

.sidebar__top {
  justify-content: space-between;
}

.brand-lockup {
  gap: var(--space-3);
}

.brand-copy {
  display: grid;
  gap: 1px;
}

.brand-copy strong {
  font-family: var(--font-display);
  font-size: 1rem;
}

.brand-copy small {
  font-size: 0.7rem;
}

.sidebar__close {
  width: 38px;
  height: 38px;
  display: none;
  place-items: center;
  color: var(--color-text-muted);
  background: transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.sidebar__context {
  gap: var(--space-2);
  color: var(--color-text-muted);
  border-block: 1px solid var(--color-border);
  padding-block: var(--space-4);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.sidebar-nav {
  display: grid;
  gap: var(--space-1);
}

.sidebar-nav a {
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  padding: 0.7rem 0.8rem;
  font-size: var(--font-size-sm);
  font-weight: 680;
  transition:
    color var(--transition-fast),
    background var(--transition-fast),
    border-color var(--transition-fast);
}

.sidebar-nav a:hover {
  color: var(--color-text-soft);
  background: var(--color-surface);
}

.sidebar-nav a.router-link-active {
  color: var(--color-text);
  background: var(--color-surface-raised);
  border-color: var(--color-border);
}

.sidebar-nav a.router-link-active svg {
  color: var(--color-accent);
}

.sidebar-footer {
  display: grid;
  gap: var(--space-3);
  margin-top: auto;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}

.profile-chip {
  min-width: 0;
  gap: var(--space-3);
}

.profile-chip__avatar {
  width: 36px;
  height: 36px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  color: var(--color-text);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border-strong);
  border-radius: 50%;
  font-weight: 750;
}

.profile-chip > div {
  min-width: 0;
  display: grid;
  gap: 1px;
}

.profile-chip strong,
.profile-chip small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-chip strong {
  font-size: var(--font-size-sm);
}

.profile-chip small {
  font-size: 0.7rem;
}

.sidebar-logout {
  justify-content: flex-start;
  gap: var(--space-3);
  color: var(--color-text-muted);
  background: transparent;
  border-radius: var(--radius-sm);
  padding: 0.65rem 0.75rem;
  font-size: var(--font-size-sm);
  font-weight: 680;
  cursor: pointer;
}

.sidebar-logout:hover {
  color: var(--color-danger);
  background: var(--color-danger-soft);
}

.workspace {
  min-width: 0;
  grid-column: 2;
  padding: var(--space-6) clamp(var(--space-5), 3vw, var(--space-8)) var(--space-8);
}

.workspace__inner {
  width: min(100%, var(--content-max));
  display: grid;
  gap: var(--space-6);
  margin-inline: auto;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--transition-fast);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1023px) {
  .app-shell {
    grid-template-columns: 1fr;
    padding-top: 64px;
  }

  .mobile-bar {
    position: fixed;
    z-index: 30;
    inset: 0 0 auto;
    height: 64px;
    display: grid;
    grid-template-columns: 40px 1fr auto;
    align-items: center;
    gap: var(--space-3);
    background: rgba(13, 16, 15, 0.94);
    border-bottom: 1px solid var(--color-border);
    padding-inline: var(--space-4);
    backdrop-filter: blur(14px);
  }

  .mobile-bar__menu {
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
    color: var(--color-text-soft);
    background: transparent;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }

  .mobile-brand {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-family: var(--font-display);
    font-weight: 700;
  }

  .mobile-context {
    color: var(--color-text-muted);
    font-size: var(--font-size-xs);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .drawer-backdrop {
    position: fixed;
    z-index: 35;
    inset: 0;
    display: block;
    background: rgba(2, 4, 3, 0.72);
    cursor: default;
    backdrop-filter: blur(3px);
  }

  .sidebar {
    width: min(320px, 88vw);
    transform: translateX(-102%);
    transition: transform 220ms ease;
  }

  .sidebar--open {
    transform: translateX(0);
  }

  .sidebar__close {
    display: grid;
  }

  .workspace {
    grid-column: 1;
    padding: var(--space-5);
  }
}

@media (max-width: 767px) {
  .workspace {
    padding: var(--space-4) var(--space-4) var(--space-7);
  }

  .workspace__inner {
    gap: var(--space-5);
  }
}
</style>
