<script setup lang="ts">
import FinanceSubNav from '@/features/finance/components/FinanceSubNav.vue'
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { AppPageContainer, EmptyState, PageHeader } from '@/components/shared'
import { Button } from '@ui/button'
import { Skeleton } from '@ui/skeleton'
import { AlertTriangle, BarChart3, Calendar, CheckCircle2, ChevronLeft, ChevronRight, PiggyBank } from 'lucide-vue-next'
import { financeApi } from '@/services/api/finance'
import { formatCurrency } from '@/utils/currency'
import { userToday } from '@/composables/useUserToday'
import { ROUTES } from '@/constants/routes'
import { yearMonthRows, type YearMonthEntry } from '@/features/finance/utils/financeHelpers'

type YearlyReport = { year: number; months: YearMonthEntry[] }

const router = useRouter()
// "Today" in the profile's timezone (the browser's date could already be another day or year)
const [currentYear, currentMonth] = userToday().split('-').map(Number) as [number, number]
const year = ref(currentYear)
const report = ref<YearlyReport | null>(null)
const loading = ref(false)

const chartRef = ref<HTMLCanvasElement | null>(null)
let chartInstance: unknown = null

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MONTH_FULL  = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

// ── Load data ─────────────────────────────────────────────────────────────────

async function load() {
  loading.value = true
  destroyChart()
  const viewed = year.value
  try {
    const r = await financeApi.yearlyReport(viewed)
    if (year.value === viewed) report.value = r
  } catch {
    if (year.value === viewed) report.value = null
  } finally {
    if (year.value === viewed) loading.value = false
  }
}

function prevYear() { year.value--; load() }
function nextYear() { year.value++; load() }
function resetYear() { year.value = currentYear; load() }

/** past = closed year · current = in progress · future = forecast (same reading as the monthly report) */
const yearMode = computed<'past' | 'current' | 'future'>(() =>
  year.value < currentYear ? 'past' : year.value > currentYear ? 'future' : 'current',
)
const yearModeLabel = computed(() => (yearMode.value === 'past' ? 'Ano fechado' : yearMode.value === 'future' ? 'Previsão' : 'Em andamento'))

/**
 * Each month with what happened and, from the current month on, what is forecast.
 * Forecasts of months already gone were never confirmed: they do not count and are flagged (`leftBehind`).
 */
const rows = computed(() => (report.value ? yearMonthRows(report.value.months, year.value, currentYear, currentMonth) : []))

// ── KPIs ──────────────────────────────────────────────────────────────────────

const sum = (pick: (r: (typeof rows.value)[number]) => number) => Math.round(rows.value.reduce((s, r) => s + pick(r), 0) * 100) / 100
const totalIncome = computed(() => sum((r) => r.income))
const totalExpenses = computed(() => sum((r) => r.expenses))
const forecastIncome = computed(() => sum((r) => r.forecastIncome))
const forecastExpenses = computed(() => sum((r) => r.forecastExpenses))
const totalSaved = computed(() => sum((r) => r.saved ?? 0))
const leftBehindCount = computed(() => rows.value.reduce((s, r) => s + r.leftBehind, 0))
/** Entrou − saiu, as on Visão Geral and the monthly report: money put away is shown apart, not subtracted */
const yearLeftover = computed(() => Math.round((totalIncome.value - totalExpenses.value) * 100) / 100)
/** What the year reaches if everything forecast happens */
const expectedIncome = computed(() => Math.round((totalIncome.value + forecastIncome.value) * 100) / 100)
const expectedExpenses = computed(() => Math.round((totalExpenses.value + forecastExpenses.value) * 100) / 100)
const expectedLeftover = computed(() => Math.round((expectedIncome.value - expectedExpenses.value) * 100) / 100)
const hasForecast = computed(() => forecastIncome.value > 0 || forecastExpenses.value > 0)

const hasData = computed(() => rows.value.some((r) => r.visible))

const columns = computed(() => {
  if (yearMode.value === 'future') {
    return [
      { label: 'Receita prevista', value: expectedIncome.value, cls: 'text-success', sub: null },
      { label: 'Despesa prevista', value: expectedExpenses.value, cls: 'text-destructive', sub: null },
      { label: 'Sobra prevista', value: expectedLeftover.value, cls: expectedLeftover.value < 0 ? 'text-destructive' : 'text-foreground', sub: null },
    ]
  }
  const current = yearMode.value === 'current'
  return [
    {
      label: current ? 'Recebido' : 'Receitas', value: totalIncome.value, cls: 'text-success',
      sub: current && forecastIncome.value > 0 ? { value: `+${formatCurrency(forecastIncome.value)}`, label: 'a receber' } : null,
    },
    {
      label: current ? 'Gasto' : 'Despesas', value: totalExpenses.value, cls: 'text-destructive',
      sub: current && forecastExpenses.value > 0 ? { value: `−${formatCurrency(forecastExpenses.value)}`, label: 'a pagar' } : null,
    },
    {
      label: current ? 'Sobra até hoje' : 'Sobrou', value: yearLeftover.value,
      cls: yearLeftover.value < 0 ? 'text-destructive' : 'text-foreground', sub: null,
    },
  ]
})

/** Months the averages are over: what happened (past, current year) or what is planned (future year) */
const effectiveMonths = computed(() =>
  rows.value
    .map((r) => ({ month: r.month, expenses: yearMode.value === 'future' ? r.expenses + r.forecastExpenses : r.expenses, income: yearMode.value === 'future' ? r.income + r.forecastIncome : r.income }))
    .filter((m) => m.income > 0 || m.expenses > 0),
)
const avgMonthlyExpenses = computed(() =>
  effectiveMonths.value.length ? effectiveMonths.value.reduce((s, m) => s + m.expenses, 0) / effectiveMonths.value.length : 0,
)
const worstMonth = computed(() => {
  const m = [...effectiveMonths.value].sort((a, b) => b.expenses - a.expenses)[0]
  return m && m.expenses > 0 ? { name: MONTH_FULL[m.month - 1], expenses: m.expenses } : null
})

/** Same status sentences as the Visão Geral month card (the old "taxa de poupança" read -2335% on small incomes) */
const status = computed<{ tone: 'ok' | 'warn' | 'danger'; text: string } | null>(() => {
  if (!hasData.value) return null
  if (yearMode.value !== 'past' && hasForecast.value) {
    if (expectedIncome.value === 0 && expectedExpenses.value === 0) return null
    if (expectedLeftover.value < 0) {
      return { tone: yearMode.value === 'future' ? 'warn' : 'danger', text: `Pelo previsto, o ano fecha ${formatCurrency(-expectedLeftover.value)} no negativo` }
    }
    return { tone: 'ok', text: expectedIncome.value > 0 ? `Pelo previsto, sobram ${Math.round((expectedLeftover.value / expectedIncome.value) * 100)}% do que entra` : 'Sem despesas previstas' }
  }
  if (totalIncome.value === 0 && totalExpenses.value === 0) return null
  if (yearLeftover.value >= 0) {
    return { tone: 'ok', text: totalIncome.value > 0 ? `Sobrou ${Math.round((yearLeftover.value / totalIncome.value) * 100)}% do que entrou` : `Sobrou ${formatCurrency(yearLeftover.value)}` }
  }
  return { tone: 'danger', text: `Saiu ${formatCurrency(-yearLeftover.value)} a mais do que entrou` }
})

const visibleRows = computed(() => rows.value.filter((r) => r.visible))

// ── Chart: what happened (solid) and the forecast (lighter) per month ──────────

function destroyChart() {
  if (chartInstance) {
    (chartInstance as { destroy: () => void }).destroy()
    chartInstance = null
  }
}

/** Axis label: "R$ 2,5k" — whole thousands repeated labels ("R$ 3k, R$ 3k, R$ 2k…") */
function axisMoney(v: number): string {
  if (Math.abs(v) < 1000) return `R$ ${Math.round(v)}`
  return `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
}

async function buildChart() {
  if (!chartRef.value || !report.value || loading.value) return
  destroyChart()

  const { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend } =
    await import('chart.js')
  Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

  const data = rows.value
  const bar = (label: string, values: number[], token: string, stack: string, forecast: boolean) => ({
    label,
    data: values,
    stack,
    backgroundColor: hsl(token, forecast ? 0.25 : 0.7),
    borderColor: hsl(token, forecast ? 0.6 : 1),
    borderWidth: 1,
    borderRadius: 4,
  })

  chartInstance = new Chart(chartRef.value, {
    type: 'bar',
    data: {
      labels: MONTH_NAMES,
      datasets: [
        bar('Receitas', data.map((m) => m.income), '--success', 'in', false),
        bar('Receitas previstas', data.map((m) => m.forecastIncome), '--success', 'in', true),
        bar('Despesas', data.map((m) => m.expenses), '--destructive', 'out', false),
        bar('Despesas previstas', data.map((m) => m.forecastExpenses), '--destructive', 'out', true),
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          // The lighter parts are explained under the chart; the legend keeps the two series
          labels: { boxWidth: 12, font: { size: 11 }, color: hsl('--muted-foreground'), filter: (item) => !item.text.includes('previstas') },
        },
        tooltip: {
          backgroundColor: hsl('--card'),
          borderColor: hsl('--border'),
          borderWidth: 1,
          padding: 10,
          titleColor: hsl('--foreground'),
          bodyColor: hsl('--muted-foreground'),
          filter: (item) => (item.parsed.y ?? 0) !== 0,
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y ?? 0)}`,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          ticks: { color: hsl('--muted-foreground'), font: { size: 11 } },
        },
        y: {
          stacked: true,
          grid: { color: hsl('--border') },
          ticks: {
            color: hsl('--muted-foreground'),
            font: { size: 11 },
            maxTicksLimit: 6,
            callback: (v) => axisMoney(Number(v)),
          },
        },
      },
    },
  })
}

watch([report, loading], async () => {
  if (!loading.value && report.value) {
    await nextTick()
    buildChart()
  }
})

onMounted(() => load())
onBeforeUnmount(() => destroyChart())

// ── Navigate to monthly report ────────────────────────────────────────────────

function goToMonth(month: number) {
  router.push({ name: ROUTES.FINANCE_REPORTS, query: { year: year.value, month } })
}

function getCSSVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function hsl(token: string, alpha = 1): string {
  const val = getCSSVar(token)
  return alpha < 1 ? `hsl(${val} / ${alpha})` : `hsl(${val})`
}
</script>

<template>
  <AppPageContainer>
    <FinanceSubNav />
    <PageHeader title="Relatório anual" subtitle="Resumo de receitas e despesas do ano." compact-mobile />

    <!-- Mensal / Anual: segmented toggle, as on Visão Geral -->
    <div class="flex gap-1 rounded-lg bg-muted p-1 mb-4 lg:w-[400px] xl:w-[440px]" role="group" aria-label="Período do relatório">
      <button
        type="button"
        aria-pressed="false"
        class="flex-1 h-8 rounded-md text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
        @click="router.push({ name: ROUTES.FINANCE_REPORTS })"
      >
        Mensal
      </button>
      <button type="button" aria-pressed="true" class="flex-1 h-8 rounded-md text-[12px] bg-primary/15 text-primary font-semibold">
        Anual
      </button>
    </div>

    <!-- Desktop: year summary on the left, chart and months on the right -->
    <div class="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] lg:gap-5 xl:gap-6 lg:items-start">
      <div class="mb-4 lg:mb-0">
        <div class="bg-card rounded-lg p-4">
          <!-- Year navigator: same controls as MonthNavigator -->
          <div class="flex flex-col items-center mb-3">
            <div class="flex items-center gap-1">
              <Button variant="ghost" size="icon" class="min-h-[44px] min-w-[44px]" aria-label="Ano anterior" @click="prevYear">
                <ChevronLeft :size="14" />
              </Button>
              <span class="min-w-28 text-center text-[13px] font-medium text-foreground tabular-nums">{{ year }}</span>
              <Button variant="ghost" size="icon" class="min-h-[44px] min-w-[44px]" aria-label="Próximo ano" @click="nextYear">
                <ChevronRight :size="14" />
              </Button>
              <Button v-if="year !== currentYear" variant="ghost" size="sm" class="min-h-[44px] px-2 text-[11px] text-muted-foreground ml-1" @click="resetYear">
                Este ano
              </Button>
            </div>
            <p class="text-[11px] text-muted-foreground -mt-0.5">{{ yearModeLabel }}</p>
          </div>

          <div v-if="loading" class="grid grid-cols-3 gap-2">
            <div v-for="i in 3" :key="i" class="flex flex-col items-center gap-1.5">
              <Skeleton class="h-2.5 w-14" />
              <Skeleton class="h-5 w-20" />
            </div>
          </div>

          <template v-else-if="report && hasData">
            <div class="grid grid-cols-3 gap-2 text-center">
              <div v-for="col in columns" :key="col.label" class="min-w-0">
                <p class="text-[10px] text-muted-foreground uppercase tracking-widest leading-tight h-[26px] flex items-end justify-center">{{ col.label }}</p>
                <p class="text-[15px] min-[400px]:text-[17px] font-semibold tabular-nums whitespace-nowrap mt-1" :class="col.cls">{{ formatCurrency(col.value) }}</p>
                <p v-if="col.sub" class="text-[10.5px] text-muted-foreground tabular-nums leading-tight mt-0.5">
                  <span class="block whitespace-nowrap">{{ col.sub.value }}</span>
                  <span class="block">{{ col.sub.label }}</span>
                </p>
              </div>
            </div>

            <!-- Year in progress: how it closes if everything forecast happens -->
            <div v-if="yearMode === 'current' && hasForecast" class="mt-3 rounded-md bg-muted px-3 py-2 text-[12px]">
              <div class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">No fim do ano (previsto)</span>
                <span class="tabular-nums font-semibold whitespace-nowrap" :class="expectedLeftover < 0 ? 'text-destructive' : 'text-success'">
                  {{ expectedLeftover > 0 ? '+' : '' }}{{ formatCurrency(expectedLeftover) }}
                </span>
              </div>
            </div>

            <div
              v-if="status"
              class="mt-3 flex items-center gap-2 rounded-md bg-muted px-2.5 py-2 text-[12px] font-medium"
              :class="status.tone === 'danger' ? 'text-destructive' : status.tone === 'warn' ? 'text-warning' : 'text-success'"
            >
              <CheckCircle2 v-if="status.tone === 'ok'" :size="14" class="shrink-0" />
              <AlertTriangle v-else :size="14" class="shrink-0" />
              <span class="leading-snug">{{ status.text }}</span>
            </div>

            <div class="mt-3 rounded-md bg-muted px-3 py-2 space-y-1 text-[12px]">
              <div class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">{{ yearMode === 'future' ? 'Despesa média prevista por mês' : 'Despesa média por mês' }}</span>
                <span class="tabular-nums font-medium whitespace-nowrap">{{ formatCurrency(avgMonthlyExpenses) }}</span>
              </div>
              <div v-if="worstMonth" class="flex items-center justify-between gap-3">
                <span class="text-muted-foreground">Mês com mais despesa</span>
                <span class="tabular-nums font-medium whitespace-nowrap">{{ worstMonth.name }} · {{ formatCurrency(worstMonth.expenses) }}</span>
              </div>
            </div>

            <!-- Forecasts of months already gone: they do not count (each month is marked below) -->
            <p v-if="leftBehindCount" class="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-warning">
              <AlertTriangle :size="13" class="shrink-0 mt-px" aria-hidden="true" />
              {{ leftBehindCount }} {{ leftBehindCount === 1 ? 'previsão de mês passado ficou' : 'previsões de meses passados ficaram' }} sem confirmar e não {{ leftBehindCount === 1 ? 'entra' : 'entram' }} nos números.
            </p>

            <div v-if="totalSaved !== 0" class="mt-3 pt-3 border-t border-border flex items-center justify-between gap-3">
              <span class="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground">
                <PiggyBank :size="14" class="text-primary" />
                Guardado no ano
              </span>
              <span class="text-[14px] font-semibold tabular-nums text-primary">{{ formatCurrency(totalSaved) }}</span>
            </div>
          </template>

          <p v-else class="text-center text-[13px] text-muted-foreground py-2">Nenhuma transação em {{ year }}.</p>
        </div>
      </div>

      <div v-if="loading" class="bg-card rounded-lg p-4">
        <Skeleton class="h-2.5 w-32 mb-3" />
        <Skeleton class="h-56 w-full" />
      </div>

      <EmptyState v-else-if="!report || !hasData" :icon="Calendar" :title="`Sem dados para ${year}`" description="Nenhuma transação encontrada neste ano." />

      <div v-else class="space-y-3">
        <!-- Bar chart -->
        <div class="bg-card rounded-lg p-4">
          <p class="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">
            <BarChart3 :size="14" class="shrink-0" />
            Receitas e despesas por mês
          </p>
          <div class="relative h-56">
            <canvas ref="chartRef" />
          </div>
          <p v-if="hasForecast" class="mt-2 text-[11px] text-muted-foreground">Parte clara das barras: previsto (ainda não confirmado).</p>
        </div>

        <!-- Months: a row opens that month's report -->
        <section class="bg-card rounded-lg overflow-hidden">
          <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
            <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Mês a mês</p>
            <span class="text-[11px] text-muted-foreground">{{ visibleRows.length }} {{ visibleRows.length === 1 ? 'mês' : 'meses' }}</span>
          </div>
          <ul class="divide-y divide-border">
            <li v-for="m in visibleRows" :key="m.month">
              <button
                type="button"
                class="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors"
                :aria-label="`Ver relatório de ${MONTH_FULL[m.month - 1]}`"
                @click="goToMonth(m.month)"
              >
                <div class="flex-1 min-w-0">
                  <p class="text-[14px] font-medium text-foreground">
                    {{ MONTH_FULL[m.month - 1] }}
                    <span v-if="m.mode === 'current'" class="text-[11px] font-normal text-muted-foreground"> · em andamento</span>
                    <span v-else-if="m.mode === 'future'" class="text-[11px] font-normal text-muted-foreground"> · previsto</span>
                  </p>
                  <!-- Future month: the forecast is the month; otherwise what happened -->
                  <p class="text-[12px] tabular-nums mt-0.5">
                    <span class="text-success">+{{ formatCurrency(m.mode === 'future' ? m.income + m.forecastIncome : m.income) }}</span>
                    <span class="text-muted-foreground"> · </span>
                    <span class="text-destructive">−{{ formatCurrency(m.mode === 'future' ? m.expenses + m.forecastExpenses : m.expenses) }}</span>
                  </p>
                  <p v-if="m.mode === 'current' && (m.forecastIncome > 0 || m.forecastExpenses > 0)" class="text-[11px] tabular-nums text-muted-foreground mt-0.5">
                    A confirmar:
                    <template v-if="m.forecastIncome > 0">+{{ formatCurrency(m.forecastIncome) }}</template>
                    <template v-if="m.forecastIncome > 0 && m.forecastExpenses > 0"> · </template>
                    <template v-if="m.forecastExpenses > 0">−{{ formatCurrency(m.forecastExpenses) }}</template>
                  </p>
                  <p v-if="m.leftBehind" class="text-[11px] text-warning mt-0.5">
                    {{ m.leftBehind }} {{ m.leftBehind === 1 ? 'previsão ficou' : 'previsões ficaram' }} sem confirmar
                  </p>
                </div>
                <div class="text-right shrink-0">
                  <p class="text-[14px] font-semibold tabular-nums" :class="m.leftover < 0 ? 'text-destructive' : 'text-foreground'">
                    {{ formatCurrency(m.leftover) }}
                  </p>
                  <p v-if="m.mode === 'future'" class="text-[11px] text-muted-foreground mt-0.5">previsto</p>
                  <p v-else-if="m.mode === 'current'" class="text-[11px] text-muted-foreground mt-0.5">até hoje</p>
                  <p
                    v-else-if="m.delta !== null && m.delta !== 0"
                    class="text-[11px] tabular-nums mt-0.5"
                    :class="m.delta > 0 ? 'text-destructive' : 'text-success'"
                  >
                    {{ m.delta > 0 ? '↑' : '↓' }} {{ formatCurrency(Math.abs(m.delta)) }} em despesas
                  </p>
                </div>
                <ChevronRight :size="14" class="text-muted-foreground shrink-0" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </AppPageContainer>
</template>
