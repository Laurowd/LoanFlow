<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from './stores/auth-store'

const auth = useAuthStore()
const sessionViewKey = computed(
  () => `${auth.token ?? 'guest'}:${auth.user?.id ?? 'anonymous'}:${auth.user?.role ?? 'none'}`,
)
</script>

<template>
  <RouterView :key="sessionViewKey" />
</template>
