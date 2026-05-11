<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppShell from '../../components/AppShell.vue'
import InstallmentTable from '../../components/InstallmentTable.vue'
import StatusBadge from '../../components/StatusBadge.vue'
import { getLoan, payInstallment, type LoanDetails } from '../../services/loan-service'

const route = useRoute()
const details = ref<LoanDetails | null>(null)
const loading = ref(true)
const error = ref('')
const payingId = ref<string | null>(null)

const loanId = computed(() => String(route.params.id))
const loan = computed(() => details.value?.loan ?? null)
const installments = computed(() => details.value?.installments ?? [])

function formatCurrency(value: number | string) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

async function loadDetails() {
  loading.value = true
  error.value = ''

  try {
    details.value = await getLoan(loanId.value)
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível carregar o contrato.'
  } finally {
    loading.value = false
  }
}

async function pay(id: string) {
  payingId.value = id
  error.value = ''

  try {
    await payInstallment(id)
    await loadDetails()
  } catch (requestError) {
    error.value = requestError instanceof Error ? requestError.message : 'Não foi possível pagar a parcela.'
  } finally {
    payingId.value = null
  }
}

onMounted(loadDetails)
</script>

<template>
  <AppShell title="Detalhes do empréstimo" subtitle="Acompanhe as condições, decisão e parcelas do contrato.">
    <p v-if="error" class="form-error">{{ error }}</p>
    <div v-if="loading" class="empty-state">Carregando detalhes...</div>

    <template v-else-if="loan">
      <section class="detail-strip">
        <div>
          <span class="eyebrow">Valor contratado</span>
          <strong>{{ formatCurrency(loan.amount) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Parcela</span>
          <strong>{{ formatCurrency(loan.installment_value) }}</strong>
        </div>
        <div>
          <span class="eyebrow">Total</span>
          <strong>{{ formatCurrency(loan.total_payable) }}</strong>
        </div>
        <StatusBadge :status="loan.status" />
      </section>

      <section class="panel">
        <span class="eyebrow">Decisão</span>
        <h2>{{ loan.decision_reason ?? 'Sem observações registradas.' }}</h2>
      </section>

      <section class="section-heading">
        <div>
          <span class="eyebrow">Cobranças</span>
          <h2>Parcelas</h2>
        </div>
      </section>

      <InstallmentTable v-if="installments.length" :installments="installments" :paying-id="payingId" @pay="pay" />
      <div v-else class="empty-state">As parcelas serão geradas quando o empréstimo for aprovado.</div>
    </template>
  </AppShell>
</template>
