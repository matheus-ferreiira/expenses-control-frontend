<script setup lang="ts">
/**
 * "Próximos meses" (Visão Geral, mês em andamento): quanto fica nas contas no fim deste mês e dos seguintes, com
 * tudo — o agendado, as faturas do cartão e o dia a dia do Orçamento. Um número por mês; tocar abre o Orçamento
 * daquele mês. Tudo vem pronto de GET /finance/balance/projection.
 */
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { financeApi } from '@/services/api/finance'
import { formatCurrency } from '@/utils/currency'
import { ROUTES } from '@/constants/routes'
import type { BalanceProjection } from '@/types/finance'

const router = useRouter()

const data = ref<BalanceProjection | null>(null)
const loading = ref(true)
let lastRequest = 0

async function load() {
  const request = ++lastRequest
  loading.value = true
  try {
    const result = await financeApi.getBalanceProjection()
    if (request === lastRequest) data.value = result
  } catch {
    // Sem a previsão o card some; o resto da Visão Geral continua funcionando
    if (request === lastRequest) data.value = null
  } finally {
    if (request === lastRequest) loading.value = false
  }
}

onMounted(load)
defineExpose({ reload: load })

function monthName(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y!, m! - 1, 1).toLocaleDateString('pt-BR', { month: 'long' })
}

const rows = computed(() =>
  (data.value?.months ?? []).map((row, i, all) => {
    const name = monthName(row.month)
    const year = row.month.slice(0, 4)
    return {
      month: row.month,
      // Com orçamento, o dia a dia já sai do saldo; sem ele, só o que está agendado
      value: row.balance_with_day_to_day ?? row.balance,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      // O ano aparece no primeiro mês e quando vira
      year: i === 0 || all[i - 1]!.month.slice(0, 4) !== year ? year : '',
      label: `${name} de ${year}`,
    }
  }),
)

const withDayToDay = computed(() => (data.value?.months ?? []).some((row) => row.balance_with_day_to_day !== null))

function openBudget(month: string) {
  router.push({ name: ROUTES.FINANCE_BUDGET, query: { month } })
}
</script>

<template>
  <div v-if="loading && !data" class="bg-card rounded-lg p-4">
    <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">Próximos meses</p>
    <div class="space-y-2.5">
      <Skeleton v-for="i in 4" :key="i" class="h-4 w-full" />
    </div>
  </div>

  <div v-else-if="rows.length" class="bg-card rounded-lg p-4">
    <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">Próximos meses</p>

    <div class="grid grid-cols-[minmax(0,1fr)_8rem_12px] gap-x-2 -mx-2 px-2 pb-1 text-[11px] text-muted-foreground" aria-hidden="true">
      <span>No fim de</span>
      <span class="text-right">Nas contas</span>
      <span />
    </div>

    <ul class="-mx-2">
      <li v-for="row in rows" :key="row.month">
        <button
          type="button"
          class="grid grid-cols-[minmax(0,1fr)_8rem_12px] gap-x-2 w-full min-h-[44px] lg:min-h-9 items-center rounded-md px-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          :aria-label="`Abrir o orçamento de ${row.label}: no fim do mês, ${formatCurrency(row.value)} nas contas`"
          @click="openBudget(row.month)"
        >
          <span class="truncate text-[13px]">
            {{ row.name }}
            <span v-if="row.year" class="text-[11px] text-muted-foreground">{{ row.year }}</span>
          </span>
          <span
            class="text-right text-[13px] font-semibold tabular-nums whitespace-nowrap"
            :class="row.value < 0 ? 'text-destructive' : 'text-success'"
          >{{ formatCurrency(row.value) }}</span>
          <ChevronRight :size="12" class="text-muted-foreground" />
        </button>
      </li>
    </ul>

    <div class="mt-3 rounded-md bg-muted px-3 py-2 text-[12px] leading-snug text-muted-foreground">
      <p v-if="withDayToDay">
        Conta tudo: contas fixas, faturas do cartão e o dia a dia do Orçamento. O que você guardar sai daqui.
      </p>
      <p v-else>
        Só entra o que está agendado: o gasto do dia a dia não. Defina os limites no Orçamento para ver quanto sobra
        de verdade.
      </p>
      <RouterLink
        :to="{ name: ROUTES.FINANCE_BUDGET }"
        class="mt-1 inline-flex items-center gap-0.5 font-medium text-primary hover:opacity-80 transition-opacity"
      >
        {{ withDayToDay ? 'Ver orçamento' : 'Definir orçamento' }}
        <ChevronRight :size="12" />
      </RouterLink>
    </div>
  </div>
</template>
