<script setup lang="ts">
import { ChevronRight, PiggyBank } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { ROUTES } from '@/constants/routes'
import { formatCurrency } from '@/utils/currency'
import type { DashboardFinance } from '@/types/dashboard'

/**
 * Finance at a glance, as the Visão Geral shows it: "Nas contas" (reserves apart, as "Guardado")
 * and the month so far. Every number comes from the backend, in cents.
 */
defineProps<{
  finance: DashboardFinance | null
  loading?: boolean
}>()

const reais = (cents: number) => cents / 100
</script>

<template>
  <div class="bg-card rounded-lg p-4">
    <div class="flex items-center justify-between gap-3 mb-3">
      <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Finanças</p>
      <RouterLink
        :to="{ name: ROUTES.FINANCE }"
        class="inline-flex items-center gap-0.5 text-[12px] font-medium text-primary"
      >
        Visão Geral
        <ChevronRight :size="14" aria-hidden="true" />
      </RouterLink>
    </div>

    <div v-if="loading || !finance" class="space-y-3">
      <div class="grid grid-cols-2 gap-3">
        <Skeleton class="h-10 w-full" />
        <Skeleton class="h-10 w-full" />
      </div>
      <Skeleton class="h-14 w-full rounded-md" />
    </div>

    <template v-else>
      <div class="grid gap-3" :class="finance.reserve_cents !== 0 ? 'grid-cols-2' : 'grid-cols-1'">
        <div>
          <p class="text-[12px] text-muted-foreground mb-1">Nas contas</p>
          <p
            class="text-[20px] font-semibold tabular-nums leading-none whitespace-nowrap"
            :class="finance.available_cents >= 0 ? 'text-success' : 'text-destructive'"
          >
            {{ formatCurrency(reais(finance.available_cents)) }}
          </p>
        </div>
        <div v-if="finance.reserve_cents !== 0">
          <p class="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground mb-1">
            <PiggyBank :size="14" class="text-primary shrink-0" aria-hidden="true" />
            Guardado
          </p>
          <p class="text-[20px] font-semibold tabular-nums leading-none whitespace-nowrap text-primary">
            {{ formatCurrency(reais(finance.reserve_cents)) }}
          </p>
        </div>
      </div>

      <div class="mt-3 rounded-md bg-muted px-3 py-2 space-y-1 text-[12px]">
        <div class="flex items-center justify-between gap-3">
          <span class="text-muted-foreground truncate">Recebido no mês</span>
          <span class="tabular-nums font-medium text-success whitespace-nowrap shrink-0">
            +{{ formatCurrency(reais(finance.month.income_cents)) }}
          </span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-muted-foreground truncate">Gasto no mês</span>
          <span class="tabular-nums font-medium text-destructive whitespace-nowrap shrink-0">
            −{{ formatCurrency(reais(finance.month.expenses_cents)) }}
          </span>
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-muted-foreground truncate">Sobra até hoje</span>
          <span
            class="tabular-nums font-medium whitespace-nowrap shrink-0"
            :class="finance.month.leftover_cents < 0 ? 'text-destructive' : 'text-foreground'"
          >
            {{ formatCurrency(reais(finance.month.leftover_cents)) }}
          </span>
        </div>
      </div>
    </template>
  </div>
</template>
