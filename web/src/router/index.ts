import { createRouter, createWebHistory } from 'vue-router'
import { onSessionInvalidated } from '../shared/auth-session'
import { useAuthStore } from '../stores/auth-store'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    requiresAdmin?: boolean
    guestOnly?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/app' },
    {
      path: '/login',
      name: 'login',
      component: () => import('../pages/Login.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('../pages/Register.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/app',
      name: 'user-dashboard',
      component: () => import('../pages/user/UserDashboard.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/app/simulate',
      name: 'loan-simulation',
      component: () => import('../pages/user/LoanSimulation.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/app/loans',
      name: 'my-loans',
      component: () => import('../pages/user/MyLoans.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/app/loans/:id',
      name: 'loan-details',
      component: () => import('../pages/user/LoanDetails.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/admin',
      name: 'admin-dashboard',
      component: () => import('../pages/admin/AdminDashboard.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/admin/loans',
      name: 'admin-loans',
      component: () => import('../pages/admin/LoanRequests.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    {
      path: '/admin/loans/:id',
      name: 'admin-loan-review',
      component: () => import('../pages/admin/LoanReview.vue'),
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    { path: '/:pathMatch(.*)*', redirect: '/app' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

function loginDestination(redirect?: string) {
  return {
    name: 'login',
    query: redirect ? { redirect } : undefined,
  }
}

onSessionInvalidated(() => {
  const auth = useAuthStore()
  const currentRoute = router.currentRoute.value
  const redirect = currentRoute.meta.requiresAuth ? currentRoute.fullPath : undefined

  auth.logout()

  if (currentRoute.name !== 'login' && currentRoute.meta.requiresAuth) {
    void router.replace(loginDestination(redirect))
  }
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  auth.restoreSession()

  if (auth.isAuthenticated && !auth.profileValidated) {
    try {
      await auth.refreshProfile()
    } catch {
      if (!auth.isAuthenticated && to.meta.requiresAuth) {
        return loginDestination(to.fullPath)
      }
    }
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return auth.user?.role === 'admin' ? { name: 'admin-dashboard' } : { name: 'user-dashboard' }
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return loginDestination(to.fullPath)
  }

  if (to.meta.requiresAdmin && auth.user?.role !== 'admin') {
    return { name: 'user-dashboard' }
  }

  return true
})

export default router
