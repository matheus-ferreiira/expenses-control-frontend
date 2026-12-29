<script setup lang="ts">
/**
 * O orçamento do mês numa conta só: entra − contas fixas − dia a dia (− fora do orçamento) = sobra.
 * Os números vêm prontos de GET /finance/budgets/plan; aqui só se mostram.
 */
import { computed } from 'vue'
import { formatCurrency } from '@/utils/currency'
import type { BudgetPlan } from '@/types/finance'

const props = defineProps<{
  plan: BudgetPlan
  /** Mês que já passou: "sobrou" em vez de "sobra" */
  past?: boolean
}>()

const over = computed(() => Math.round((props.plan.day_to_day.planned - props.plan.day_to_day.limits) * 100) / 100)

const lines = computed(() => {
  const p = props.plan
  const rows: Array<{ label: string; value: string; cls: string; sub: string | null }> = [
    {
      label: 'Entra',
      value: formatCurrency(p.income.total),
      cls: 'text-success',
      sub: p.income.pending > 0 && p.income.confirmed > 0 ? `${formatCurrency(p.income.confirmed)} já recebido` : null,
    },
    {
      label: 'Contas fixas',
      value: `−${formatCurrency(p.fixed.total)}`,
      cls: 'text-foreground',
      sub: p.fixed.confirmed > 0 && p.fixed.pending > 0 ? `${formatCurrency(p.fixed.confirmed)} já saiu` : null,
    },
    {
      label: 'Dia a dia',
      value: `−${formatCurrency(p.day_to_day.planned)}`,
      cls: over.value > 0 ? 'text-destructive' : 'text-foreground',
      sub: p.budget_id === null
        ? 'Sem limites neste mês'
        : over.value > 0 ? `${formatCurrency(over.value)} acima dos limites` : null,
    },
  ]
  if (p.outside.total > 0) {
    rows.push({ label: 'Fora do orçamento', value: `−${formatCurrency(p.outside.total)}`, cls: 'text-warning', sub: null })
  }
  return rows
})

const leftoverTone = computed(() => (props.plan.leftover < 0 ? 'text-destructive' : 'text-success'))

const leftoverNote = computed(() => {
  const p = props.plan
  if (p.income.total === 0) return 'Nada entra neste mês: cadastre seu salário como receita fixa.'
  if (p.leftover < 0) return `Sai ${formatCurrency(-p.leftover)} a mais do que entra.`
  if (p.saved.confirmed > 0) return `${formatCurrency(p.saved.confirmed)} já guardado`
  return props.past ? null : 'Para guardar neste mês'
})

/** Barra: o que já saiu de tudo o que sai no mês */
const donePct = computed(() => {
  const { total, done } = props.plan.spending
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
})
</script>

<template>
  <div>
    <dl class="space-y-2">
      <div v-for="line in lines" :key="line.label" class="flex items-start justify-between gap-3">
        <dt class="text-[13px] text-muted-foreground">{{ line.label }}</dt>
        <dd class="text-right">
          <span class="text-[14px] font-medium tabular-nums whitespace-nowrap" :class="line.cls">{{ line.value }}</span>
          <span v-if="line.sub" class="block text-[11px] text-muted-foreground tabular-nums">{{ line.sub }}</span>
        </dd>
      </div>
    </dl>

    <div class="mt-3 pt-3 border-t border-border flex items-start justify-between gap-3">
      <p class="text-[13px] font-medium text-foreground pt-1">{{ past ? 'Sobrou' : 'Sobra' }}</p>
      <div class="text-right">
        <p class="text-[20px] font-semibold tabular-nums whitespace-nowrap" :class="leftoverTone">
          {{ formatCurrency(plan.leftover) }}
        </p>
        <p v-if="leftoverNote" class="text-[11px] tabular-nums" :class="plan.leftover < 0 ? 'text-destructive' : 'text-muted-foreground'">
          {{ leftoverNote }}
        </p>
      </div>
    </div>

    <div v-if="plan.spending.total > 0" class="mt-3">
      <div class="flex items-center justify-between gap-3 text-[11px] text-muted-foreground mb-1.5">
        <span>Já saiu</span>
        <span class="tabular-nums">
          <span class="font-medium text-foreground">{{ formatCurrency(plan.spending.done) }}</span>
          de {{ formatCurrency(plan.spending.total) }}
        </span>
      </div>
      <div class="h-1.5 rounded-full bg-muted overflow-hidden">
        <div class="h-full rounded-full bg-primary transition-all duration-700" :style="{ width: `${donePct}%` }" />
      </div>
    </div>
  </div>
</template>
