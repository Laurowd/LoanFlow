<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  status: string
}>()

const statusCopy: Record<string, string> = {
  pending_review: 'Em revisão',
  auto_approved: 'Autoaprovado',
  approved: 'Aprovado',
  active: 'Ativo',
  paid: 'Quitado',
  rejected: 'Rejeitado',
  pending: 'Pendente',
}

const label = computed(() => statusCopy[props.status] ?? props.status)
const tone = computed(() => `status-badge status-badge--${props.status.replace('_', '-')}`)
</script>

<template>
  <span :class="tone">{{ label }}</span>
</template>
