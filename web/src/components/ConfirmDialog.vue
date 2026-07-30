<script setup lang="ts">
import { CircleAlert, ShieldCheck, X } from '@lucide/vue'
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description: string
    confirmLabel: string
    tone?: 'primary' | 'danger'
    loading?: boolean
  }>(),
  {
    tone: 'primary',
    loading: false,
  },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const titleId = useId()
const descriptionId = useId()
const confirmButton = ref<HTMLButtonElement | null>(null)
const dialog = ref<HTMLElement | null>(null)
let previouslyFocused: HTMLElement | null = null
let appWasInert = false
let bodyOverflow = ''

function setModalEnvironment(active: boolean) {
  const appRoot = document.querySelector<HTMLElement>('#app')

  if (active) {
    appWasInert = appRoot?.inert ?? false
    bodyOverflow = document.body.style.overflow

    if (appRoot) {
      appRoot.inert = true
    }

    document.body.style.overflow = 'hidden'
    return
  }

  if (appRoot) {
    appRoot.inert = appWasInert
  }

  document.body.style.overflow = bodyOverflow
}

function canRestoreFocus(element: HTMLElement | null) {
  return (
    Boolean(element?.isConnected) &&
    !element?.matches(':disabled, [aria-disabled="true"], [inert] *')
  )
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previouslyFocused =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      setModalEnvironment(true)
      await nextTick()
      confirmButton.value?.focus()
    } else {
      setModalEnvironment(false)
      await nextTick()

      if (canRestoreFocus(previouslyFocused)) {
        previouslyFocused?.focus()
      } else {
        document.querySelector<HTMLElement>('#main-content')?.focus()
      }

      previouslyFocused = null
    }
  },
)

function cancel() {
  if (!props.loading) {
    emit('cancel')
  }
}

onBeforeUnmount(() => {
  if (props.open) {
    setModalEnvironment(false)
  }
})

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    cancel()
    return
  }

  if (event.key !== 'Tab' || !dialog.value) {
    return
  }

  const focusable = Array.from(
    dialog.value.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, textarea'),
  )

  if (!focusable.length) {
    return
  }

  const first = focusable[0]
  const last = focusable[focusable.length - 1]

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dialog-backdrop" @click.self="cancel">
      <section
        ref="dialog"
        class="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        :aria-busy="loading"
        :aria-labelledby="titleId"
        :aria-describedby="descriptionId"
        @keydown="handleKeydown"
      >
        <button
          class="confirm-dialog__close"
          type="button"
          :disabled="loading"
          aria-label="Fechar"
          @click="cancel"
        >
          <X :size="20" aria-hidden="true" />
        </button>
        <span class="confirm-dialog__icon" :class="`confirm-dialog__icon--${tone}`">
          <CircleAlert v-if="tone === 'danger'" :size="22" aria-hidden="true" />
          <ShieldCheck v-else :size="22" aria-hidden="true" />
        </span>
        <span class="eyebrow">Confirmação</span>
        <h2 :id="titleId">{{ title }}</h2>
        <p :id="descriptionId">{{ description }}</p>
        <div class="button-row">
          <button class="button button--quiet" type="button" :disabled="loading" @click="cancel">
            Cancelar
          </button>
          <button
            ref="confirmButton"
            class="button"
            :class="tone === 'danger' ? 'button--danger' : 'button--primary'"
            type="button"
            :disabled="loading"
            @click="emit('confirm')"
          >
            {{ loading ? 'Processando...' : confirmLabel }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.dialog-backdrop {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(2, 4, 3, 0.78);
  padding: var(--space-4);
  backdrop-filter: blur(5px);
}

.confirm-dialog {
  position: relative;
  width: min(460px, 100%);
  display: grid;
  gap: var(--space-4);
  color: var(--color-text);
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  box-shadow: var(--shadow-lg);
}

.confirm-dialog__close {
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  color: var(--color-text-muted);
  background: transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.confirm-dialog__close:hover {
  color: var(--color-text);
  background: var(--color-surface-muted);
}

.confirm-dialog__icon {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  color: var(--color-accent);
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: var(--radius-sm);
}

.confirm-dialog__icon--danger {
  color: var(--color-danger);
  background: var(--color-danger-soft);
  border-color: var(--color-danger-border);
}

.confirm-dialog .button-row {
  justify-content: flex-end;
  margin-top: var(--space-2);
}

@media (max-width: 480px) {
  .confirm-dialog {
    padding: var(--space-5);
  }

  .confirm-dialog .button-row {
    flex-direction: column-reverse;
  }
}
</style>
