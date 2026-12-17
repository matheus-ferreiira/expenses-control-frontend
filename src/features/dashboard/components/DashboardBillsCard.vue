<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCircle2, ChevronRight, CreditCard, Receipt } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { ROUTES } from '@/constants/routes'
import { formatCurrency } from '@/utils/currency'
import { formatDate } from '@/utils/date'
import { cycleLabel } from '@/features/finance/utils/financeHelpers'
import { billDueLabel } from '../utils/labels'
import type { DashboardBill, DashboardBills } from '@/types/dashboard'

/**
 * "A pagar": account forecasts and card statements due in the next 7 days, overdue ones included.
 * The list and the total come from the backend (Finance rules), in cents.
 */
const props = defineProps<{
  bills: DashboardBills | null
  loading?: boolean
}>()

const router = useRouter()

const untilLabel = computed(() =>
  props.bills ? formatDate(props.bills.until, { day: '2-digit', month: 'short' }) : '',
)

function title(bill: DashboardBill): string {
  return bill.kind === 'card_statement' && bill.cycle ? `${bill.title} · ${cycleLabel(bill.cycle)}` : bill.title
}

function detail(bill: DashboardBill): string {
  const due = billDueLabel(bill.days_until, bill.due_on)
  return bill.account_name ? `${due} · ${bill.account_name}` : due
}

function open(bill: DashboardBill): void {
  // Statements are paid on Cartões; forecasts are confirmed in "A confirmar" on the Visão Geral
  router.push({ name: bill.kind === 'card_statement' ? ROUTES.FINANCE_CARDS : ROUTES.FINANCE })
}
</script>

<template>
  <div class="bg-card rounded-lg p-4">
    <div class="flex items-center justify-between gap-3">
      <p class="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground whitespace-nowrap">
        <Receipt :size="14" class="shrink-0" aria-hidden="true" />
        A pagar
      </p>
      <Skeleton v-if="loading" class="h-5 w-24" />
      <span
        v-else-if="bills && bills.count > 0"
        class="text-[16px] font-semibold tabular-nums whitespace-nowrap text-destructive"
      >
        −{{ formatCurrency(bills.total_cents / 100) }}
      </span>
    </div>

    <div v-if="loading" class="mt-3 space-y-3">
      <div v-for="i in 2" :key="i" class="flex items-center gap-3">
        <Skeleton class="size-8 rounded-lg shrink-0" />
        <Skeleton class="h-3.5 flex-1" />
        <Skeleton class="h-3.5 w-16" />
      </div>
    </div>

    <template v-else-if="bills">
      <p class="mt-1 text-[12px] text-muted-foreground tabular-nums">
        <template v-if="bills.count > 0">
          {{ bills.count }} {{ bills.count === 1 ? 'conta' : 'contas' }} até {{ untilLabel }}
          <span v-if="bills.overdue_count > 0" class="text-destructive font-medium">
            · {{ bills.overdue_count }} {{ bills.overdue_count === 1 ? 'vencida' : 'vencidas' }}
          </span>
        </template>
        <span v-else class="inline-flex items-center gap-1.5 text-success font-medium">
          <CheckCircle2 :size="14" aria-hidden="true" />
          Nada para pagar até {{ untilLabel }}.
        </span>
      </p>

      <ul v-if="bills.count > 0" class="-mx-4 -mb-4 mt-3 border-t border-border divide-y divide-border">
        <li v-for="bill in bills.items" :key="`${bill.kind}-${bill.id}`">
          <button
            type="button"
            class="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors"
            @click="open(bill)"
          >
            <span class="size-8 rounded-lg bg-muted grid place-items-center shrink-0">
              <CreditCard v-if="bill.kind === 'card_statement'" :size="15" class="text-muted-foreground" aria-hidden="true" />
              <Receipt v-else :size="15" class="text-muted-foreground" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[14px] font-medium truncate">{{ title(bill) }}</span>
              <span class="block text-[12px] truncate" :class="bill.overdue ? 'text-destructive' : 'text-muted-foreground'">
                {{ detail(bill) }}
              </span>
            </span>
            <span class="text-[14px] font-semibold tabular-nums whitespace-nowrap text-destructive">
              −{{ formatCurrency(bill.amount_cents / 100) }}
            </span>
            <ChevronRight :size="14" class="text-muted-foreground shrink-0" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>
