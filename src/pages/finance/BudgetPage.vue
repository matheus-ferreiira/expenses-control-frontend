<script setup lang="ts">
/**
 * Orçamento do mês como um plano só: quanto entra, as contas fixas (já agendadas), os limites do dia a dia e quanto
 * sobra. Os números vêm prontos de GET /finance/budgets/plan; o orçamento gravado guarda só os limites.
 * /finance/budget?month=AAAA-MM abre um mês (Próximos meses, na Visão Geral).
 */
import FinanceSubNav from '@/features/finance/components/FinanceSubNav.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { ChevronRight, SlidersHorizontal, Plus, Copy, Flag } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'
import { AppPageContainer, PageHeader } from '@/components/shared'
import { Skeleton } from '@ui/skeleton'
import MonthNavigator from '@/features/finance/components/MonthNavigator.vue'
import BudgetConfigSheet from '@/features/finance/components/BudgetConfigSheet.vue'
import BudgetPlanSummary from '@/features/finance/components/BudgetPlanSummary.vue'
import CategoryIconTile from '@/features/finance/components/CategoryIconTile.vue'
import { useFinanceStore } from '@/stores/finance'
import { useToast } from '@/composables/useToast'
import { financeApi } from '@/services/api/finance'
import { formatCurrency } from '@/utils/currency'
import { formatDate } from '@/utils/date'
import { ROUTES } from '@/constants/routes'
import type { Budget, BudgetPlanFixedRow, BudgetPlanLimit, BudgetPlanRow } from '@/types/finance'

const store = useFinanceStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const now = new Date()
const asked = typeof route.query.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(route.query.month) ? route.query.month : null
const selectedYear = ref(asked ? Number(asked.slice(0, 4)) : now.getFullYear())
const selectedMonth = ref(asked ? Number(asked.slice(5, 7)) : now.getMonth() + 1)

const configSheetOpen = ref(false)
const previousBudget = ref<Budget | null>(null)
const copyingPrevious = ref(false)

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const prevMonthLabel = computed(() => {
  const d = new Date(selectedYear.value, selectedMonth.value - 2, 1)
  return `${MONTH_NAMES[d.getMonth()]} de ${d.getFullYear()}`
})

// MonthNavigator (same as Visão Geral) works with "YYYY-MM"
const monthKey = computed(() => `${selectedYear.value}-${String(selectedMonth.value).padStart(2, '0')}`)
const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
const isCurrentMonth = computed(() => monthKey.value === currentKey)
const isPast = computed(() => monthKey.value < currentKey)

function selectMonth(key: string) {
  selectedYear.value = Number(key.slice(0, 4))
  selectedMonth.value = Number(key.slice(5, 7))
}

function shiftMonth(delta: number) {
  const d = new Date(selectedYear.value, selectedMonth.value - 1 + delta, 1)
  selectMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
}

function loadPlan() {
  return store.fetchBudgetPlan(selectedMonth.value, selectedYear.value)
}

async function loadPreviousBudget() {
  const key = monthKey.value
  try {
    const previous = await financeApi.budgets.getPrevious(selectedMonth.value, selectedYear.value)
    if (key === monthKey.value) previousBudget.value = previous
  } catch {
    if (key === monthKey.value) previousBudget.value = null
  }
}

watch(monthKey, (key) => {
  // Keep the address in step, so going back or sharing opens the same month
  if (route.query.month !== key) router.replace({ query: { ...route.query, month: key } })
  loadPlan()
  loadPreviousBudget()
})

onMounted(async () => {
  if (!store.categories.length) store.fetchCategories()
  await Promise.all([loadPlan(), loadPreviousBudget()])
})

/** The plan on screen: only the selected month's (the store keeps the last one fetched) */
const plan = computed(() => (store.budgetPlan?.month === monthKey.value ? store.budgetPlan : null))
const loading = computed(() => store.loadingBudgetPlan && !plan.value)

const limits = computed(() => plan.value?.day_to_day.items.map((i) => ({ category_id: i.category_id, amount: i.amount })) ?? [])
const fixedByCategory = computed(() => {
  const totals: Record<string, number> = {}
  for (const row of plan.value?.fixed.items ?? []) {
    if (row.category_id) totals[row.category_id] = Math.round(((totals[row.category_id] ?? 0) + row.amount) * 100) / 100
  }
  return totals
})

async function copyFromPrevious() {
  if (!previousBudget.value || copyingPrevious.value) return
  copyingPrevious.value = true
  try {
    await store.createBudget({
      month: selectedMonth.value,
      year: selectedYear.value,
      items: previousBudget.value.items.map((i) => ({ category_id: i.category_id, amount: i.amount })),
    })
    toast.success(`Limites copiados de ${prevMonthLabel.value.toLowerCase()}`)
    await loadPlan()
  } catch {
    toast.error('Erro ao copiar orçamento')
  } finally {
    copyingPrevious.value = false
  }
}

const dayMonth = (date: string) => formatDate(date, { day: '2-digit', month: '2-digit' })

function fixedDetail(row: BudgetPlanFixedRow): string {
  const status = row.via === 'card' ? 'No cartão' : row.status === 'confirmed' ? 'Pago' : 'A pagar'
  return [dayMonth(row.date), row.via === 'card' ? null : row.source, status].filter(Boolean).join(' · ')
}

function incomeDetail(row: BudgetPlanRow): string {
  return `${dayMonth(row.date)} · ${row.status === 'confirmed' ? 'Recebido' : 'A receber'}`
}

function limitDetail(item: BudgetPlanLimit): string {
  const base = `${formatCurrency(item.spent)} de ${formatCurrency(item.amount)}`
  return item.scheduled > 0 ? `${base} · ${formatCurrency(item.scheduled)} a pagar` : base
}

const barTone = (status: string) => (status === 'exceeded' ? 'bg-destructive' : status === 'warning' ? 'bg-warning' : 'bg-primary')
const pct = (value: number, of: number) => (of > 0 ? Math.min(100, (value / of) * 100) : 0)
</script>

<template>
  <AppPageContainer>
    <FinanceSubNav />

    <PageHeader title="Orçamento" subtitle="Quanto entra, quanto sai e quanto sobra no mês." compact-mobile>
      <template v-if="plan" #actions>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground hover:brightness-110 transition-colors"
          @click="configSheetOpen = true"
        >
          <SlidersHorizontal class="size-3.5" />
          Limites
        </button>
      </template>
    </PageHeader>

    <!-- Desktop: the month on the left, its lists on the right (as on Visão Geral) -->
    <div class="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] lg:gap-5 xl:gap-6 lg:items-start">
      <div class="mb-4 lg:mb-0 space-y-3">
        <div class="bg-card rounded-lg p-4">
          <div class="flex justify-center mb-4">
            <MonthNavigator
              :month="monthKey"
              :is-current-month="isCurrentMonth"
              @prev="shiftMonth(-1)"
              @next="shiftMonth(1)"
              @reset="selectMonth(currentKey)"
              @select-month="selectMonth"
            />
          </div>

          <div v-if="loading" class="space-y-3">
            <div v-for="i in 4" :key="i" class="flex justify-between">
              <Skeleton class="h-4 w-24" />
              <Skeleton class="h-4 w-20" />
            </div>
          </div>
          <BudgetPlanSummary v-else-if="plan" :plan="plan" :past="isPast" />
          <p v-else class="text-center text-[13px] text-muted-foreground py-2">Não foi possível carregar o orçamento.</p>
        </div>

        <!-- No limits this month: copy last month's or set them -->
        <template v-if="plan && !plan.budget_id">
          <button
            v-if="previousBudget"
            type="button"
            :disabled="copyingPrevious"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-card text-left transition-colors hover:bg-muted/50 disabled:opacity-40"
            @click="copyFromPrevious"
          >
            <span class="size-9 rounded-lg bg-muted grid place-items-center shrink-0">
              <Copy :size="16" class="text-primary" />
            </span>
            <div class="flex-1 min-w-0">
              <p class="text-[14px] font-medium text-foreground">Copiar limites de {{ prevMonthLabel.toLowerCase() }}</p>
              <p class="text-[12px] text-muted-foreground mt-0.5">As mesmas categorias e os mesmos valores</p>
            </div>
            <ChevronRight :size="14" class="text-muted-foreground shrink-0" />
          </button>

          <button
            type="button"
            class="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-card text-left transition-colors hover:bg-muted/50"
            @click="configSheetOpen = true"
          >
            <span class="size-9 rounded-lg bg-muted grid place-items-center shrink-0">
              <Plus :size="16" class="text-muted-foreground" />
            </span>
            <div class="flex-1 min-w-0">
              <p class="text-[14px] font-medium text-foreground">Definir limites do dia a dia</p>
              <p class="text-[12px] text-muted-foreground mt-0.5">Quanto cada categoria pode gastar além das contas fixas</p>
            </div>
            <ChevronRight :size="14" class="text-muted-foreground shrink-0" />
          </button>
        </template>
      </div>

      <div v-if="plan" class="space-y-3">
        <!-- Day to day: the limits and what each category already used -->
        <section v-if="plan.budget_id" class="bg-card rounded-lg overflow-hidden">
          <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Dia a dia</p>
            <span class="text-[12px] font-medium tabular-nums whitespace-nowrap">{{ formatCurrency(plan.day_to_day.limits) }}</span>
          </div>
          <ul class="divide-y divide-border">
            <li v-for="item in plan.day_to_day.items" :key="item.category_id" class="px-4 py-2.5">
              <div class="flex items-center gap-3">
                <CategoryIconTile :name="item.category_name" :color="item.category_color" :icon="item.category_icon" />
                <div class="flex-1 min-w-0">
                  <p class="text-[14px] font-medium text-foreground truncate">{{ item.category_name }}</p>
                  <p class="text-[12px] text-muted-foreground tabular-nums truncate mt-0.5">{{ limitDetail(item) }}</p>
                </div>
                <span
                  class="text-[14px] font-semibold tabular-nums shrink-0"
                  :class="item.status === 'exceeded' ? 'text-destructive' : item.status === 'warning' ? 'text-warning' : 'text-muted-foreground'"
                >
                  {{ Math.round(item.percentage) }}%
                </span>
              </div>
              <div class="mt-2 ml-11 h-1.5 rounded-full bg-muted overflow-hidden flex">
                <div class="h-full transition-all duration-700" :class="barTone(item.status)" :style="{ width: `${pct(item.spent, item.amount)}%` }" />
                <div
                  v-if="item.scheduled > 0"
                  class="h-full opacity-40"
                  :class="barTone(item.status)"
                  :style="{ width: `${Math.max(0, pct(item.spent + item.scheduled, item.amount) - pct(item.spent, item.amount))}%` }"
                />
              </div>
            </li>
            <li>
              <button
                type="button"
                class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-[12px] font-medium text-primary hover:bg-muted/50 transition-colors"
                @click="configSheetOpen = true"
              >
                <SlidersHorizontal :size="14" />
                Editar limites
              </button>
            </li>
          </ul>
        </section>

        <!-- Fixed bills: what is scheduled, never typed into the budget -->
        <section class="bg-card rounded-lg overflow-hidden">
          <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Contas fixas</p>
            <span class="text-[12px] font-medium tabular-nums whitespace-nowrap">{{ formatCurrency(plan.fixed.total) }}</span>
          </div>
          <ul v-if="plan.fixed.items.length" class="divide-y divide-border">
            <li v-for="row in plan.fixed.items" :key="row.id" class="flex items-center gap-3 px-4 py-2.5">
              <CategoryIconTile :name="row.category_name ?? row.description" :color="row.category_color" :icon="row.category_icon" />
              <div class="flex-1 min-w-0">
                <p class="text-[14px] font-medium text-foreground truncate">{{ row.description }}</p>
                <p class="text-[12px] text-muted-foreground truncate mt-0.5">{{ fixedDetail(row) }}</p>
              </div>
              <span class="text-[14px] font-semibold tabular-nums whitespace-nowrap shrink-0 text-destructive">−{{ formatCurrency(row.amount) }}</span>
            </li>
          </ul>
          <p v-else class="px-4 py-3 text-[12px] text-muted-foreground leading-snug">
            Nenhuma conta fixa neste mês. Aluguel, contas, assinaturas e parcelas cadastrados como fixos aparecem aqui.
          </p>
          <p v-if="plan.fixed.items.some((r) => r.via === 'card')" class="px-4 pb-3 text-[11px] text-muted-foreground leading-snug">
            No cartão, conta no mês da compra; a fatura é só o pagamento e não entra de novo.
          </p>
        </section>

        <!-- What comes in -->
        <section class="bg-card rounded-lg overflow-hidden">
          <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Entra</p>
            <span class="text-[12px] font-medium tabular-nums whitespace-nowrap text-success">{{ formatCurrency(plan.income.total) }}</span>
          </div>
          <ul v-if="plan.income.items.length" class="divide-y divide-border">
            <li v-for="row in plan.income.items" :key="row.id" class="flex items-center gap-3 px-4 py-2.5">
              <CategoryIconTile :name="row.category_name ?? row.description" :color="row.category_color" :icon="row.category_icon" />
              <div class="flex-1 min-w-0">
                <p class="text-[14px] font-medium text-foreground truncate">{{ row.description }}</p>
                <p class="text-[12px] text-muted-foreground truncate mt-0.5">{{ incomeDetail(row) }}</p>
              </div>
              <span class="text-[14px] font-semibold tabular-nums whitespace-nowrap shrink-0 text-success">+{{ formatCurrency(row.amount) }}</span>
            </li>
          </ul>
          <p v-else class="px-4 py-3 text-[12px] text-muted-foreground leading-snug">
            Nada entra neste mês. Cadastre o salário como receita fixa para o orçamento saber quanto entra.
          </p>
        </section>

        <!-- Day to day that no limit covers -->
        <section v-if="plan.outside.total > 0" class="bg-card rounded-lg overflow-hidden">
          <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Fora do orçamento</p>
            <span class="text-[12px] font-medium tabular-nums whitespace-nowrap text-warning">{{ formatCurrency(plan.outside.total) }}</span>
          </div>
          <ul class="divide-y divide-border">
            <li v-for="row in plan.outside.categories" :key="row.category_id ?? 'none'" class="flex items-center gap-3 px-4 py-2.5">
              <CategoryIconTile :name="row.category_name" :color="row.category_color" :icon="row.category_icon" />
              <p class="flex-1 min-w-0 text-[14px] font-medium truncate" :class="row.category_id ? 'text-foreground' : 'text-warning'">
                {{ row.category_name }}
              </p>
              <span class="text-[14px] font-semibold tabular-nums whitespace-nowrap shrink-0 text-destructive">−{{ formatCurrency(row.total) }}</span>
            </li>
          </ul>
          <p class="px-4 py-3 text-[11px] text-muted-foreground leading-snug border-t border-border">
            Gastos avulsos em categorias sem limite. Saem da sobra: dê um limite a elas para planejar.
          </p>
        </section>

        <!-- Goals: where the leftover goes -->
        <section v-if="plan.goals.items.length" class="bg-card rounded-lg overflow-hidden">
          <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Metas</p>
            <button
              type="button"
              class="inline-flex items-center gap-0.5 text-[12px] font-medium text-primary"
              @click="router.push({ name: ROUTES.FINANCE_GOALS })"
            >
              Ver metas
              <ChevronRight :size="14" />
            </button>
          </div>
          <ul class="divide-y divide-border">
            <li v-for="goal in plan.goals.items" :key="goal.id" class="flex items-center gap-3 px-4 py-2.5">
              <span
                class="size-8 rounded-lg grid place-items-center shrink-0"
                :style="{ background: (goal.color ?? '#34d399') + '26', color: goal.color ?? '#34d399' }"
              >
                <Flag :size="15" :stroke-width="1.9" aria-hidden="true" />
              </span>
              <p class="flex-1 min-w-0 text-[14px] font-medium text-foreground truncate">{{ goal.name }}</p>
              <span class="text-[13px] text-muted-foreground tabular-nums whitespace-nowrap shrink-0">{{ formatCurrency(goal.amount) }} por mês</span>
            </li>
          </ul>
          <p class="px-4 py-3 text-[11px] text-muted-foreground leading-snug border-t border-border">Os aportes saem da sobra.</p>
        </section>
      </div>
    </div>
  </AppPageContainer>

  <BudgetConfigSheet
    v-if="plan"
    v-model:open="configSheetOpen"
    :month="selectedMonth"
    :year="selectedYear"
    :budget-id="plan.budget_id"
    :limits="limits"
    :income="plan.income.total"
    :fixed="plan.fixed.total"
    :fixed-by-category="fixedByCategory"
    @saved="loadPlan"
  />
</template>
