<script setup lang="ts">
import { computed, ref } from 'vue'
import { Skeleton } from '@ui/skeleton'
import { Search, Inbox, Plus, Loader2, ChevronDown, AlertCircle } from 'lucide-vue-next'
import type { Transaction } from '@/types/finance'
import { formatCurrency } from '@/utils/currency'
import { groupTransactionsByDate } from '../utils/financeHelpers'
import TransactionCard from './TransactionCard.vue'

const props = defineProps<{
  transactions: Transaction[]
  loading?: boolean
  /** When true, the list renders without its own outer card  (already inside a parent container). */
  nested?: boolean
  /** Show when there are no results due to search/filter (vs truly empty). */
  hasFilter?: boolean
  /** Total account balance for computing end-of-day running balance. */
  totalBalance?: number
  /**
   * Total count from the backend pagination meta. When provided and greater than
   * transactions.length, a "load all" banner is shown at the bottom of the list.
   */
  totalCount?: number
  /** True while the "load all" fetch is in progress — shows spinner in the banner. */
  loadingAll?: boolean
  /** ID of a just-created transaction to highlight temporarily */
  highlightedId?: string
  /** Month context: drives empty-state copy. */
  monthContext?: 'current' | 'past' | 'future'
  /** Error message to display instead of the transaction list. */
  error?: string | null
  /**
   * Pending items go to an open "A confirmar" block on top (nearest first, each with "Paguei/Recebi");
   * the list below shows only what already happened.
   */
  splitScheduled?: boolean
  /** Show only this many of the latest items, with "Ver mais". */
  limit?: number
  /** A narrowing filter (search, account, category, day, type) is on: list everything, unsplit. */
  showAll?: boolean
  /** The "A confirmar" filter: the block lists every pending item, with nothing below it. */
  onlyPending?: boolean
  /** "YYYY-MM-DD" in the user's timezone, for "A pagar · hoje" and "Atrasada" (defaults to the profile's today) */
  today?: string
}>()

const emit = defineEmits<{
  select: [transaction: Transaction]
  addNew: []
  /** Emitted when the user clicks "Carregar todas" in the truncation banner. */
  loadAll: []
  /** Emitted when the user clicks "Tentar novamente" in the error state. */
  retry: []
  /** Long press quick-confirm (parent calls the API). */
  confirm: [transaction: Transaction]
  /** Long press quick-delete (parent opens confirm dialog). */
  quickDelete: [id: string]
  /** Long press quick-duplicate (parent opens form with prefill). */
  quickDuplicate: [transaction: Transaction]
}>()

const split = computed(() => props.splitScheduled && !props.showAll)
const scheduled = computed(() => (split.value ? props.transactions.filter((t) => t.status === 'pending') : []))
const happened = computed(() => (split.value ? props.transactions.filter((t) => t.status !== 'pending') : props.transactions))

// Pending items read nearest first (overdue on top); what happened reads latest first
const SCHEDULED_PREVIEW = 3
const scheduledSorted = computed(() =>
  [...scheduled.value].sort((a, b) => a.transaction_date.localeCompare(b.transaction_date)),
)
const scheduledExpanded = ref(false)
const scheduledVisible = computed(() =>
  props.onlyPending || scheduledExpanded.value ? scheduledSorted.value : scheduledSorted.value.slice(0, SCHEDULED_PREVIEW),
)
const scheduledHidden = computed(() => scheduledSorted.value.length - scheduledVisible.value.length)
const scheduledIn = computed(() => scheduled.value.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0))
const scheduledOut = computed(() => scheduled.value.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0))

const expanded = ref(false)
const limited = computed(() => !!props.limit && !props.showAll && !expanded.value && happened.value.length > props.limit)
const visible = computed(() => {
  if (!limited.value) return happened.value
  return [...happened.value].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date)).slice(0, props.limit)
})
const hiddenCount = computed(() => happened.value.length - visible.value.length)
const groups = computed(() => groupTransactionsByDate(visible.value, props.totalBalance))

/** True when the backend has more results than what's currently loaded (only offered once all are shown). */
const isTruncated = computed(() =>
  !limited.value && props.totalCount != null && props.totalCount > props.transactions.length,
)

</script>

<template>
  <!-- Loading -->
  <div v-if="loading">
    <div v-for="i in 3" :key="i">
      <div class="flex items-center justify-between px-4 pt-2.5 pb-1">
        <Skeleton class="h-2.5 w-14" />
        <Skeleton class="h-2.5 w-16" />
      </div>
      <div v-for="j in 2" :key="j" class="flex items-center gap-3 px-4 py-3 min-h-[48px]">
        <Skeleton class="size-10 rounded-xl shrink-0" />
        <div class="flex-1 space-y-1.5">
          <Skeleton class="h-3 w-1/2" />
          <Skeleton class="h-2.5 w-1/4" />
        </div>
        <Skeleton class="h-3.5 w-20 shrink-0" />
      </div>
    </div>
  </div>

  <!-- Error state -->
  <div v-else-if="error" class="flex flex-col items-center justify-center py-16 gap-3">
    <div class="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
      <AlertCircle :size="22" class="text-destructive" />
    </div>
    <p class="text-[14px] font-semibold text-foreground">Erro ao carregar transações</p>
    <p class="text-[12px] text-muted-foreground">Verifique sua conexão e tente novamente</p>
    <button
      type="button"
      class="text-[13px] text-primary font-medium mt-1"
      @click="emit('retry')"
    >
      Tentar novamente
    </button>
  </div>

  <!-- Empty state -->
  <div v-else-if="transactions.length === 0" class="flex flex-col items-center justify-center py-16">
    <div class="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
      <component
        :is="hasFilter ? Search : Inbox"
        :size="22"
        class="text-muted-foreground"
      />
    </div>
    <p class="text-[15px] font-semibold text-foreground mt-4">
      {{ hasFilter
        ? 'Nenhuma transação encontrada'
        : monthContext === 'past'
          ? 'Sem transações neste período'
          : 'Nenhum gasto ainda este mês' }}
    </p>
    <p class="text-[13px] text-muted-foreground mt-1 text-center max-w-[220px]">
      {{ hasFilter
        ? 'Ajuste os filtros ou registre uma nova.'
        : monthContext === 'past'
          ? 'Nenhuma movimentação registrada neste mês.'
          : 'Ótimo começo! Registre sua primeira transação.' }}
    </p>
    <button
      v-if="!hasFilter && monthContext !== 'past'"
      type="button"
      class="mt-4 inline-flex items-center gap-1.5 h-10 px-5 rounded-lg text-foreground text-[13px] font-medium hover:bg-muted active:scale-95 transition-all"
      @click="emit('addNew')"
    >
      <Plus :size="14" /> Registrar agora
    </button>
  </div>

  <!-- Grouped list -->
  <div v-else :class="nested ? '' : 'rounded-md overflow-clip'">
    <!-- A confirmar: open on top, nearest first, each row with "Paguei / Recebi" -->
    <section v-if="scheduled.length" class="border-b border-border" aria-labelledby="tx-to-confirm">
      <div class="flex items-center justify-between gap-2 px-4 pt-3 pb-1.5">
        <h3 id="tx-to-confirm" class="text-[11px] font-semibold uppercase tracking-widest text-warning">
          A confirmar ({{ scheduled.length }})
        </h3>
        <span class="flex gap-2 text-[12px] tabular-nums whitespace-nowrap">
          <span v-if="scheduledIn > 0" class="text-success">+{{ formatCurrency(scheduledIn) }}</span>
          <span v-if="scheduledOut > 0" class="text-destructive">−{{ formatCurrency(scheduledOut) }}</span>
        </span>
      </div>
      <ul class="divide-y divide-border border-t border-border">
        <TransactionCard
          v-for="t in scheduledVisible"
          :key="t.id"
          :transaction="t"
          :today="today"
          :highlighted="t.id === highlightedId"
          @select="emit('select', $event)"
          @confirm="emit('confirm', $event)"
          @quick-delete="emit('quickDelete', $event)"
          @quick-duplicate="emit('quickDuplicate', $event)"
        />
      </ul>
      <button
        v-if="scheduledHidden > 0"
        type="button"
        class="w-full border-t border-border py-3 text-[13px] font-medium text-primary hover:bg-muted/40 transition-colors"
        @click="scheduledExpanded = true"
      >
        Ver todas ({{ scheduled.length }})
      </button>
    </section>

    <p v-if="split && !groups.length && !onlyPending" class="px-4 py-6 text-center text-[12px] text-muted-foreground">
      Nada lançado ainda neste mês, só o que está para confirmar.
    </p>

    <template v-for="group in groups" :key="group.date">
      <!-- Date header: what came in (green) and went out (red) that day, aligned with the amounts -->
      <div class="flex justify-between items-center gap-2 px-4 pt-3 pb-1">
        <span class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {{ group.label }}
        </span>
        <span class="flex gap-2 text-[12px] tabular-nums whitespace-nowrap">
          <span v-if="group.income > 0" class="text-success">+{{ formatCurrency(group.income) }}</span>
          <span v-if="group.expenses > 0" class="text-destructive">−{{ formatCurrency(group.expenses) }}</span>
        </span>
      </div>

      <!-- Transactions -->
      <ul class="divide-y divide-border">
        <TransactionCard
          v-for="t in group.transactions"
          :key="t.id"
          :transaction="t"
          :today="today"
          :highlighted="t.id === highlightedId"
          @select="emit('select', $event)"
          @confirm="emit('confirm', $event)"
          @quick-delete="emit('quickDelete', $event)"
          @quick-duplicate="emit('quickDuplicate', $event)"
        />
      </ul>
    </template>

    <!-- Only the latest items until asked for more -->
    <button
      v-if="limited"
      type="button"
      class="w-full border-t border-border py-3 text-[13px] font-medium text-primary hover:bg-muted/40 transition-colors"
      @click="expanded = true"
    >
      Ver mais ({{ hiddenCount }})
    </button>

    <!-- Truncation banner — shown when backend has more results than current page -->
    <div
      v-if="isTruncated"
      class="border-t border-border px-4 py-3 flex items-center justify-between gap-3"
    >
      <p class="text-[12px] text-muted-foreground">
        Exibindo <span class="font-semibold text-foreground">{{ transactions.length }}</span>
        de <span class="font-semibold text-foreground">{{ totalCount }}</span> transações neste período.
      </p>
      <button
        type="button"
        :disabled="loadingAll"
        class="flex-shrink-0 inline-flex items-center gap-1.5 h-7 px-3 rounded-md text-[11px] font-semibold bg-muted text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        @click="emit('loadAll')"
      >
        <Loader2 v-if="loadingAll" :size="11" class="animate-spin" />
        <ChevronDown v-else :size="11" />
        {{ loadingAll ? 'Carregando...' : 'Carregar todas' }}
      </button>
    </div>
  </div>
</template>
