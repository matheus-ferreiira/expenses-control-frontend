<script setup lang="ts">
/**
 * "Próximos meses" (Visão Geral, mês em andamento): quanto fica disponível no fim deste mês e dos seguintes.
 * "Só o fixo" é o mesmo número do card Saldo de cada mês; "Com o dia a dia" também tira o que o Orçamento
 * ainda deixa gastar. Tudo vem pronto de GET /finance/balance/projection.
 */
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { financeApi } from '@/services/api/finance'
import { formatCurrency } from '@/utils/currency'
import type { BalanceProjection } from '@/types/finance'

const emit = defineEmits<{
  /** Mês tocado (AAAA-MM): a Visão Geral abre esse mês */
  select: [month: string]
}>()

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
      ...row,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      // O ano aparece no primeiro mês e quando vira
      year: i === 0 || all[i - 1]!.month.slice(0, 4) !== year ? year : '',
      label: `${name} de ${year}`,
    }
  }),
)

const withDayToDay = computed(() => rows.value.some((row) => row.balance_with_day_to_day !== null))

/** Exemplo do rodapé: o primeiro mês inteiro com orçamento (o mês atual só tem o que falta dele) */
const example = computed(() => {
  const full = rows.value.slice(1).find((row) => row.day_to_day !== null)
  return full ?? rows.value.find((row) => row.day_to_day !== null) ?? null
})

const grid = computed(() =>
  withDayToDay.value
    ? 'grid grid-cols-[minmax(0,1fr)_6rem_6.5rem_12px] gap-x-2'
    : 'grid grid-cols-[minmax(0,1fr)_7rem_12px] gap-x-2',
)

const tone = (value: number) => (value < 0 ? 'text-destructive' : 'text-success')

function ariaLabel(row: (typeof rows.value)[number]): string {
  const fixed = `só o fixo ${formatCurrency(row.balance)}`
  if (!withDayToDay.value) return `Abrir ${row.label}: no fim do mês, ${fixed}`
  const daily = row.balance_with_day_to_day === null ? 'sem orçamento' : formatCurrency(row.balance_with_day_to_day)
  return `Abrir ${row.label}: no fim do mês, ${fixed}, com o dia a dia ${daily}`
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

    <div :class="grid" class="-mx-2 px-2 pb-1 text-[11px] text-muted-foreground" aria-hidden="true">
      <span>No fim de</span>
      <span class="text-right">{{ withDayToDay ? 'Só o fixo' : 'Saldo' }}</span>
      <span v-if="withDayToDay" class="text-right">Com o dia a dia</span>
      <span />
    </div>

    <ul class="-mx-2">
      <li v-for="row in rows" :key="row.month">
        <button
          type="button"
          :class="grid"
          class="w-full min-h-[44px] lg:min-h-9 items-center rounded-md px-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          :aria-label="ariaLabel(row)"
          @click="emit('select', row.month)"
        >
          <span class="truncate text-[13px]">
            {{ row.name }}
            <span v-if="row.year" class="text-[11px] text-muted-foreground">{{ row.year }}</span>
          </span>
          <span
            class="text-right text-[13px] tabular-nums whitespace-nowrap"
            :class="withDayToDay ? (row.balance < 0 ? 'text-destructive' : 'text-muted-foreground') : ['font-semibold', tone(row.balance)]"
          >{{ formatCurrency(row.balance) }}</span>
          <span
            v-if="withDayToDay"
            class="text-right text-[13px] tabular-nums whitespace-nowrap"
            :class="row.balance_with_day_to_day === null ? 'text-muted-foreground' : ['font-semibold', tone(row.balance_with_day_to_day)]"
          >{{ row.balance_with_day_to_day === null ? '—' : formatCurrency(row.balance_with_day_to_day) }}</span>
          <ChevronRight :size="12" class="text-muted-foreground" />
        </button>
      </li>
    </ul>

    <div class="mt-3 rounded-md bg-muted px-3 py-2 text-[12px] leading-snug text-muted-foreground">
      <p v-if="withDayToDay">
        "Com o dia a dia" tira de cada mês o que o Orçamento ainda deixa gastar, sem repetir o que já está
        agendado<template v-if="example && example.day_to_day !== null"> ({{ monthName(example.month) }}: {{ formatCurrency(example.day_to_day) }})</template>.
      </p>
      <p v-else>
        Só entra o que está agendado: o gasto do dia a dia não. Defina limites no Orçamento para ver quanto sobra de
        verdade.
      </p>
      <RouterLink
        to="/finance/budget"
        class="mt-1 inline-flex items-center gap-0.5 font-medium text-primary hover:opacity-80 transition-opacity"
      >
        {{ withDayToDay ? 'Ajustar orçamento' : 'Definir orçamento' }}
        <ChevronRight :size="12" />
      </RouterLink>
    </div>
  </div>
</template>
