<script setup lang="ts">
import { Landmark, ShieldCheck } from '@lucide/vue'
import LoanFlowMark from './LoanFlowMark.vue'

defineProps<{
  eyebrow: string
  title: string
  description: string
}>()
</script>

<template>
  <main class="auth-layout">
    <section class="auth-story" aria-labelledby="auth-story-title">
      <div class="auth-story__top">
        <span class="auth-brand"
          ><LoanFlowMark class="auth-brand__mark" :size="36" /> LoanFlow</span
        >
        <span class="demo-badge">Ambiente demonstrativo</span>
      </div>

      <div class="auth-story__copy">
        <span class="eyebrow">{{ eyebrow }}</span>
        <h1 id="auth-story-title">{{ title }}</h1>
        <p>{{ description }}</p>
      </div>

      <div class="auth-story__trust">
        <div>
          <Landmark :size="19" aria-hidden="true" />
          <span>Jornada completa de crédito pessoal</span>
        </div>
        <div>
          <ShieldCheck :size="19" aria-hidden="true" />
          <span>Decisão orientada por renda e score</span>
        </div>
      </div>

      <slot name="story" />
    </section>

    <section class="auth-form-panel">
      <div class="auth-mobile-header" aria-label="LoanFlow — ambiente demonstrativo">
        <span class="auth-brand"
          ><LoanFlowMark class="auth-brand__mark" :size="34" /> LoanFlow</span
        >
        <span class="demo-badge">Ambiente demo</span>
      </div>

      <div class="auth-form-panel__inner">
        <slot />
      </div>
    </section>
  </main>
</template>

<style scoped>
.auth-layout {
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 58%) minmax(0, 42%);
  overflow-x: clip;
  background: var(--color-canvas);
}

.auth-story,
.auth-form-panel {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.auth-story {
  position: relative;
  isolation: isolate;
  justify-content: space-between;
  overflow: hidden;
  background:
    linear-gradient(112deg, rgba(59, 212, 160, 0.11), transparent 52%),
    linear-gradient(180deg, #111713, #11130f);
  border-right: 1px solid var(--color-border);
  padding: clamp(var(--space-5), 5vw, var(--space-8));
}

.auth-story::after {
  position: absolute;
  z-index: -1;
  right: -13rem;
  bottom: -17rem;
  width: 36rem;
  height: 36rem;
  border: 1px solid rgba(59, 212, 160, 0.14);
  transform: rotate(18deg);
  content: '';
}

.auth-story__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.auth-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-3);
  font-family: var(--font-display);
  font-weight: 730;
}

.demo-badge {
  color: #bcebd8;
  background: var(--color-accent-soft);
  border: 1px solid var(--color-accent-border);
  border-radius: 999px;
  padding: 0.35rem 0.62rem;
  font-size: 0.68rem;
  font-weight: 760;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.auth-story__copy {
  display: grid;
  gap: var(--space-5);
  margin-block: var(--space-8);
}

.auth-story__copy h1 {
  max-width: 10ch;
  font-size: var(--font-size-hero);
  font-weight: 580;
  letter-spacing: -0.055em;
  line-height: 0.86;
}

.auth-story__copy p {
  max-width: 45ch;
  color: var(--color-text-soft);
  font-size: clamp(1rem, 1.5vw, 1.16rem);
}

.auth-story__trust {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-top: 1px solid var(--color-border);
}

.auth-story__trust > div {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
  padding: var(--space-4) var(--space-4) 0 0;
  font-size: var(--font-size-sm);
  line-height: 1.45;
}

.auth-story__trust svg {
  color: var(--color-accent);
}

.auth-form-panel {
  justify-content: center;
  background: var(--color-surface);
  padding: clamp(var(--space-5), 4vw, var(--space-8));
}

.auth-form-panel__inner {
  width: min(100%, 520px);
  display: grid;
  gap: var(--space-5);
  margin-inline: auto;
}

.auth-mobile-header {
  display: none;
}

@media (max-width: 1100px) {
  .auth-layout {
    grid-template-columns: 1fr;
  }

  .auth-form-panel {
    min-height: auto;
    order: -1;
    padding-block: var(--space-7);
  }

  .auth-story {
    min-height: 480px;
    border-top: 1px solid var(--color-border);
    border-right: 0;
  }

  .auth-story__copy h1 {
    font-size: clamp(3rem, 10vw, 5.5rem);
  }
}

@media (max-width: 767px) {
  .auth-layout {
    display: block;
  }

  .auth-story {
    display: none;
  }

  .auth-form-panel {
    min-height: 100vh;
    min-height: 100dvh;
    justify-content: flex-start;
    padding: max(var(--space-5), env(safe-area-inset-top))
      max(var(--space-5), env(safe-area-inset-right))
      max(var(--space-6), env(safe-area-inset-bottom))
      max(var(--space-5), env(safe-area-inset-left));
  }

  .auth-mobile-header {
    width: min(100%, 520px);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin: 0 auto var(--space-7);
  }

  .auth-mobile-header .demo-badge {
    flex: 0 0 auto;
  }
}

@media (min-width: 1101px) and (max-height: 800px) {
  .auth-story,
  .auth-form-panel {
    min-height: 100vh;
    min-height: 100dvh;
    padding-block: var(--space-5);
  }

  .auth-story__copy {
    gap: var(--space-3);
    margin-block: var(--space-5);
  }

  .auth-story__copy h1 {
    font-size: clamp(3.5rem, 5.5vw, 5.25rem);
    line-height: 0.9;
  }

  .auth-story__trust > div {
    padding-top: var(--space-3);
  }
}

@media (max-width: 520px) {
  .auth-form-panel {
    padding-right: max(var(--space-4), env(safe-area-inset-right));
    padding-left: max(var(--space-4), env(safe-area-inset-left));
  }

  .auth-mobile-header {
    margin-bottom: var(--space-6);
  }

  .auth-mobile-header .demo-badge {
    padding-inline: var(--space-2);
    font-size: 0.62rem;
  }

  .auth-form-panel__inner {
    gap: var(--space-4);
  }
}
</style>
