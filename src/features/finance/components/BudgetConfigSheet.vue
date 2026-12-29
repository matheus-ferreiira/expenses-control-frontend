<script setup lang="ts">
/**
 * Limites do dia a dia do mês. O que entra e as contas fixas vêm do plano (já agendados): aqui só se decide quanto
 * cada categoria pode gastar além deles, vendo na hora quanto sobra.
 */
import { computed, ref, watch } from 'vue'
import { Sheet, SheetContent } from '@ui/sheet'
import { ArrowLeft, Loader2, Plus, X } from 'lucide-vue-next'
import { isAxiosError } from 'axios'
import { findIcon } from '@/lib/icons'
import { formatCurrency } from '@/utils/currency'
import { useToast } from '@/composables/useToast'
import { useFinanceStore } from '@/stores/finance'
import type { BudgetItemInput } from '@/types/finance'
import BudgetItemSheet from './BudgetItemSheet.vue'

const props = defineProps<{
  open: boolean
  month: number
  year: number
  /** Orçamento já gravado do mês (null: ainda não tem) */
  budgetId: string | null
  /** Limites atuais */
  limits: BudgetItemInput[]
  /** Entra no mês (receitas agendadas e recebidas) */
  income: number
  /** Contas fixas do mês */
  fixed: number
  fixedByCategory: Record<string, number>
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  saved: []
}>()

const store = useFinanceStore()
const toast = useToast()

const items = ref<BudgetItemInput[]>([])
const submitting = ref(false)
const itemSheetOpen = ref(false)
const editingItemIdx = ref<number | null>(null)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) items.value = props.limits.map((i) => ({ category_id: i.category_id, amount: Number(i.amount) }))
  },
)

const editingItem = computed<BudgetItemInput | null>(() =>
  editingItemIdx.value === null ? null : (items.value[editingItemIdx.value] ?? null),
)
const usedCategoryIds = computed(() => items.value.map((i) => i.category_id))

const round2 = (n: number) => Math.round(n * 100) / 100
const afterFixed = computed(() => round2(props.income - props.fixed))
const limitsTotal = computed(() => round2(items.value.reduce((sum, i) => sum + i.amount, 0)))
const leftover = computed(() => round2(afterFixed.value - limitsTotal.value))

function category(id: string) {
  return store.categories.find((c) => c.id === id)
}

function openAddItem() {
  editingItemIdx.value = null
  itemSheetOpen.value = true
}

function openEditItem(idx: number) {
  editingItemIdx.value = idx
  itemSheetOpen.value = true
}

function onItemConfirm(item: BudgetItemInput) {
  if (editingItemIdx.value !== null) {
    items.value[editingItemIdx.value] = item
    editingItemIdx.value = null
  } else {
    items.value.push(item)
  }
}

function close() {
  emit('update:open', false)
}

async function submit() {
  if (submitting.value) return
  submitting.value = true
  try {
    if (props.budgetId) {
      await store.updateBudget(props.budgetId, { items: items.value })
      toast.success('Orçamento atualizado')
    } else {
      await store.createBudget({ month: props.month, year: props.year, items: items.value })
      toast.success('Orçamento criado')
    }
    emit('saved')
    close()
  } catch (err: unknown) {
    const errors = isAxiosError(err) && err.response?.status === 422 ? (err.response.data?.errors ?? {}) : null
    const first = errors ? Object.values(errors)[0] : null
    toast.error(first ? String(Array.isArray(first) ? first[0] : first) : 'Erro ao salvar orçamento')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent
      side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-h-[92vh] flex flex-col [&>button]:hidden"
    >
      <div class="mx-auto mt-3 mb-0 h-1 w-10 rounded-full bg-border shrink-0" />

      <div class="flex items-center gap-2 px-4 pt-3 pb-4 border-b border-border shrink-0">
        <button
          type="button"
          class="p-1.5 rounded-lg hover:bg-card text-muted-foreground transition-colors"
          aria-label="Voltar"
          @click="close"
        >
          <ArrowLeft :size="18" aria-hidden="true" />
        </button>
        <h3 class="text-[15px] font-semibold leading-none">Limites do dia a dia</h3>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-5 space-y-5">
        <!-- O que já está decidido pelo que está agendado -->
        <div class="rounded-md bg-muted px-3 py-2 space-y-1 text-[12px]">
          <div class="flex items-center justify-between gap-3">
            <span class="text-muted-foreground">Entra no mês</span>
            <span class="tabular-nums font-medium text-success whitespace-nowrap">{{ formatCurrency(income) }}</span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="text-muted-foreground">Contas fixas</span>
            <span class="tabular-nums font-medium whitespace-nowrap">−{{ formatCurrency(fixed) }}</span>
          </div>
          <div class="flex items-center justify-between gap-3 border-t border-border pt-1">
            <span class="text-foreground">Para o dia a dia e para guardar</span>
            <span class="tabular-nums font-semibold whitespace-nowrap" :class="afterFixed < 0 ? 'text-destructive' : 'text-foreground'">
              {{ formatCurrency(afterFixed) }}
            </span>
          </div>
          <p v-if="income === 0" class="text-warning leading-snug pt-1">
            Nada entra neste mês. Cadastre seu salário como receita fixa para o orçamento saber quanto entra.
          </p>
        </div>

        <div>
          <p class="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-3">Categorias com limite</p>

          <div v-if="items.length > 0" class="space-y-1.5 mb-3">
            <div
              v-for="(item, idx) in items"
              :key="item.category_id"
              class="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-card"
            >
              <span
                class="size-9 rounded-lg flex items-center justify-center shrink-0"
                :style="{ background: (category(item.category_id)?.color ?? '#888888') + '26', color: category(item.category_id)?.color ?? '#888888' }"
              >
                <component
                  v-if="category(item.category_id)?.icon && findIcon(category(item.category_id)!.icon!)"
                  :is="findIcon(category(item.category_id)!.icon!)!.component"
                  :size="18"
                  aria-hidden="true"
                />
                <span v-else class="text-[12px] font-bold">{{ category(item.category_id)?.name?.charAt(0) ?? '?' }}</span>
              </span>
              <div class="flex-1 min-w-0">
                <p class="text-[13px] font-medium text-foreground truncate">{{ category(item.category_id)?.name ?? 'Categoria' }}</p>
                <p class="text-[11px] text-muted-foreground tabular-nums">{{ formatCurrency(item.amount) }} por mês</p>
              </div>
              <button
                type="button"
                class="h-8 px-2 rounded-lg text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
                @click="openEditItem(idx)"
              >
                Editar
              </button>
              <button
                type="button"
                class="size-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-muted transition-colors shrink-0"
                :aria-label="`Tirar ${category(item.category_id)?.name ?? 'categoria'}`"
                @click="items.splice(idx, 1)"
              >
                <X :size="14" aria-hidden="true" />
              </button>
            </div>
          </div>

          <button
            type="button"
            class="w-full flex items-center justify-center gap-1.5 h-10 rounded-lg bg-card text-[12px] font-medium text-primary hover:brightness-110 transition-colors"
            @click="openAddItem"
          >
            <Plus :size="14" />
            Adicionar categoria
          </button>
        </div>

        <!-- Resultado ao vivo -->
        <div class="rounded-md bg-muted px-3 py-2 space-y-1 text-[12px]">
          <div class="flex items-center justify-between gap-3">
            <span class="text-muted-foreground">Dia a dia</span>
            <span class="tabular-nums font-medium whitespace-nowrap">−{{ formatCurrency(limitsTotal) }}</span>
          </div>
          <div class="flex items-center justify-between gap-3 border-t border-border pt-1">
            <span class="font-medium text-foreground">Sobra</span>
            <span class="tabular-nums font-semibold whitespace-nowrap" :class="leftover < 0 ? 'text-destructive' : 'text-success'">
              {{ formatCurrency(leftover) }}
            </span>
          </div>
          <p v-if="leftover < 0" class="text-destructive leading-snug pt-1">
            Os limites passam do que sobra depois das contas fixas.
          </p>
        </div>
      </div>

      <div class="px-4 pt-3 pb-8 border-t border-border shrink-0 flex gap-2">
        <button
          type="button"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium transition-colors bg-muted text-foreground"
          :disabled="submitting"
          @click="close"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="flex-1 h-11 rounded-lg font-medium text-[14px] flex items-center justify-center gap-2 transition-all active:scale-[0.98] bg-primary text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="submitting"
          @click="submit"
        >
          <Loader2 v-if="submitting" :size="16" class="animate-spin" />
          Salvar
        </button>
      </div>
    </SheetContent>
  </Sheet>

  <BudgetItemSheet
    v-model:open="itemSheetOpen"
    :categories="store.categories"
    :editing-item="editingItem"
    :used-category-ids="usedCategoryIds"
    :fixed-by-category="fixedByCategory"
    @confirm="onItemConfirm"
  />
</template>
