<script setup lang="ts">
import { computed, onUnmounted, ref, type Component } from 'vue'
import { AlertCircle, ArrowLeftRight, Check, Clock, Copy, CreditCard, Trash2, Wallet } from 'lucide-vue-next'
import type { Transaction } from '@/types/finance'
import { formatCurrency } from '@/utils/currency'
import { findIcon } from '@/lib/icons'
import { userToday } from '@/composables/useUserToday'
import { ACCOUNT_TYPE_ICONS, billMonthName, daysUntil } from '../utils/financeHelpers'

const props = defineProps<{
  transaction: Transaction
  highlighted?: boolean
  /** Inside a card bill: the bill is the context already, so card purchases leave it out of their status. */
  inStatement?: boolean
  /** "YYYY-MM-DD" in the user's timezone (defaults to the profile's today) */
  today?: string
}>()

const emit = defineEmits<{
  select: [transaction: Transaction]
  confirm: [transaction: Transaction]
  quickDelete: [id: string]
  quickDuplicate: [transaction: Transaction]
}>()

const isPending = computed(() => props.transaction.status === 'pending')
const isTransfer = computed(() => props.transaction.type === 'transfer')
const isIncome = computed(() => props.transaction.type === 'income')
/** A purchase on a card (not a bill payment): it is settled with the bill, never one by one */
const onCard = computed(() => !!props.transaction.card_id && !isTransfer.value)

const highlightBg = computed(() => {
  if (!props.highlighted) return ''
  if (isIncome.value) return 'bg-success/[0.08]'
  if (props.transaction.type === 'expense') return 'bg-destructive/[0.08]'
  return 'bg-muted'
})

// ── Amount: the colour says the kind (out red, in green, transfer grey) ────
const amountClass = computed(() => {
  if (props.transaction.amount === 0 || isTransfer.value) return 'text-muted-foreground'
  return isIncome.value ? 'text-success' : 'text-destructive'
})

const amountPrefix = computed(() => {
  if (props.transaction.amount === 0 || isTransfer.value) return ''
  return isIncome.value ? '+' : '−'
})

// ── Where the money moved: account, card or from → to ──────────────────────
const source = computed<{ icon: Component; label: string }>(() => {
  const t = props.transaction
  if (isTransfer.value) {
    const to = t.destination_account?.name ?? (t.card ? `Cartão ${t.card.name}` : '?')
    return { icon: ArrowLeftRight, label: `${t.account?.name ?? '?'} → ${to}` }
  }
  if (t.card_id) return { icon: CreditCard, label: `Cartão ${t.card?.name ?? ''}`.trim() }
  const account = t.account
  if (!account) return { icon: Wallet, label: '' }
  const asAccount = account.type === 'checking' || account.type === 'savings'
  return { icon: ACCOUNT_TYPE_ICONS[account.type] ?? Wallet, label: asAccount ? `Conta ${account.name}` : account.name }
})

const subtitle = computed(() => {
  const t = props.transaction
  const parts: string[] = []
  if (source.value.label) parts.push(source.value.label)
  if (t.reconciliation_status === 'conflict') parts.push('Conciliação pendente')
  if (t.economic_kind === 'unknown') parts.push('Finalidade desconhecida')
  if (t.economic_kind === 'reimbursement') parts.push('Reembolso · sem renda')
  if (t.economic_kind === 'shared_expense') parts.push(`Parte pessoal ${formatCurrency((t.economic_effect?.expense ?? 0) / 100)}`)
  if (!isTransfer.value) parts.push(t.category?.name ?? 'Sem categoria')
  if (t.is_recurring) parts.push('Fixa')
  return parts.join(' · ')
})

// ── Status: paid, received, on which bill, or what still has to happen ─────
type Tone = 'muted' | 'warning' | 'danger' | 'info'

const status = computed<{ label: string; icon: Component; tone: Tone } | null>(() => {
  const t = props.transaction
  const [, m, d] = t.transaction_date.split('-')
  const day = `${d}/${m}`

  if (onCard.value) {
    if (props.inStatement) return isPending.value ? { label: 'Prevista', icon: Clock, tone: 'warning' } : null
    const bill = t.card_cycle ? `Fatura de ${billMonthName(t.card_cycle)}` : 'No cartão'
    return { label: bill, icon: isPending.value ? Clock : CreditCard, tone: isPending.value ? 'warning' : 'info' }
  }

  if (isPending.value) {
    const days = daysUntil(t.transaction_date, props.today ?? userToday())
    if (days < 0) {
      const late = -days
      return { label: `Atrasada · ${late} ${late === 1 ? 'dia' : 'dias'}`, icon: AlertCircle, tone: 'danger' }
    }
    const when = days === 0 ? 'hoje' : day
    const verb = isTransfer.value ? 'Agendada' : isIncome.value ? 'A receber' : 'A pagar'
    return { label: `${verb} · ${when}`, icon: Clock, tone: 'warning' }
  }

  if (isTransfer.value) return { label: 'Transferência', icon: ArrowLeftRight, tone: 'muted' }
  return { label: isIncome.value ? 'Recebido' : 'Pago', icon: Check, tone: 'muted' }
})

const STATUS_CLASS: Record<Tone, string> = {
  muted: 'text-muted-foreground',
  warning: 'text-warning',
  danger: 'text-destructive',
  info: 'text-info',
}

/** One tap from the list: "Paguei / Recebi" with the real amount and date (the parent opens the sheet) */
const canConfirm = computed(() => isPending.value && !onCard.value && !props.inStatement)
const confirmLabel = computed(() => {
  const verb = isTransfer.value ? 'Confirmar' : isIncome.value ? 'Recebi' : 'Paguei'
  return `${verb}: ${props.transaction.description}`
})

// ── Long press ─────────────────────────────────────────────────────────────
const liRef = ref<HTMLElement | null>(null)
const longPressActive = ref(false)
let pressTimer: ReturnType<typeof setTimeout> | null = null
let outsideClickHandler: ((e: Event) => void) | null = null
let wasLongPress = false

function startPress() {
  if (pressTimer || longPressActive.value) return
  pressTimer = setTimeout(() => {
    pressTimer = null
    longPressActive.value = true
    wasLongPress = true
    requestAnimationFrame(() => {
      outsideClickHandler = (e: Event) => {
        if (!liRef.value?.contains(e.target as Node)) {
          closeLongPress()
        }
      }
      document.addEventListener('click', outsideClickHandler, true)
    })
  }, 500)
}

function cancelPress() {
  if (pressTimer !== null) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
}

function closeLongPress() {
  longPressActive.value = false
  if (outsideClickHandler) {
    document.removeEventListener('click', outsideClickHandler, true)
    outsideClickHandler = null
  }
}

function handleClick() {
  if (wasLongPress) { wasLongPress = false; return }
  if (longPressActive.value) return
  emit('select', props.transaction)
}

function handleQuickConfirm() {
  closeLongPress()
  emit('confirm', props.transaction)
}

function handleQuickDelete() {
  closeLongPress()
  emit('quickDelete', props.transaction.id)
}

function handleQuickDuplicate() {
  closeLongPress()
  emit('quickDuplicate', props.transaction)
}

onUnmounted(() => {
  if (pressTimer !== null) clearTimeout(pressTimer)
  if (outsideClickHandler) document.removeEventListener('click', outsideClickHandler, true)
})
</script>

<template>
  <li :id="`tx-${transaction.id}`" ref="liRef" class="relative">

    <!-- ── Long press action row ──────────────────────────────────────────── -->
    <div
      v-if="longPressActive"
      class="flex items-center gap-2 px-4 py-3 animate-in fade-in duration-150 transition-all"
    >
      <button
        v-if="isPending"
        type="button"
        class="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg text-[12px] font-medium bg-muted text-success "
        @click.stop="handleQuickConfirm"
      >
        <Check :size="13" />
        Confirmar
      </button>
      <button
        type="button"
        class="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg text-[12px] font-medium bg-muted text-muted-foreground "
        @click.stop="handleQuickDuplicate"
      >
        <Copy :size="13" />
        Duplicar
      </button>
      <button
        type="button"
        class="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg text-[12px] font-medium bg-muted text-destructive "
        @click.stop="handleQuickDelete"
      >
        <Trash2 :size="13" />
        Excluir
      </button>
    </div>

    <!-- ── Normal row: what it is · how much and its situation · "Paguei/Recebi" when it is still to happen ── -->
    <div v-else class="flex items-center transition-colors duration-150" :class="highlightBg">
      <button
        type="button"
        class="flex-1 min-w-0 flex items-center gap-3 py-3 pl-4 text-left cursor-pointer select-none"
        :class="canConfirm ? 'pr-2' : 'pr-4'"
        @mousedown="startPress"
        @mouseup="cancelPress"
        @touchstart.passive="startPress"
        @touchend="cancelPress"
        @touchmove.passive="cancelPress"
        @click="handleClick"
      >
        <!-- Avatar: category icon and colour; transfers get the arrows -->
        <span
          v-if="!isTransfer"
          class="rounded-lg flex items-center justify-center size-9 shrink-0"
          :style="transaction.category?.color ? {
            background: transaction.category.color + '26',
            color: transaction.category.color,
          } : {
            background: 'rgba(255,255,255,0.08)',
            color: 'hsl(var(--muted-foreground))',
          }"
        >
          <component
            v-if="transaction.category?.icon && findIcon(transaction.category.icon)"
            :is="findIcon(transaction.category.icon)!.component"
            :size="16"
            :stroke-width="1.9"
            aria-hidden="true"
          />
          <span v-else class="text-[12px] font-semibold">
            {{ transaction.description.charAt(0).toUpperCase() }}
          </span>
        </span>
        <span
          v-else
          class="rounded-lg flex items-center justify-center size-9 shrink-0 text-muted-foreground"
          style="background: rgba(255,255,255,0.08)"
        >
          <ArrowLeftRight :size="15" :stroke-width="1.9" aria-hidden="true" />
        </span>

        <!-- Description + where it moved · category -->
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5">
            <p class="text-[14px] font-medium text-foreground leading-tight truncate">
              {{ transaction.description }}
            </p>
            <span
              v-if="transaction.installment_number && transaction.total_installments"
              class="inline-flex items-center h-4 px-1.5 rounded text-[10px] font-semibold text-muted-foreground shrink-0 bg-muted"
            >
              {{ transaction.installment_number }}/{{ transaction.total_installments }}
            </span>
          </div>
          <p v-if="subtitle" class="flex items-center gap-1 text-[12px] text-muted-foreground mt-1 min-w-0">
            <component :is="source.icon" :size="12" class="shrink-0" aria-hidden="true" />
            <span class="truncate">{{ subtitle }}</span>
          </p>
        </div>

        <!-- Amount + situation -->
        <span class="shrink-0 flex flex-col items-end gap-1">
          <span class="text-[14px] leading-tight tabular-nums whitespace-nowrap font-semibold" :class="amountClass">
            {{ amountPrefix }}{{ formatCurrency(transaction.amount) }}
          </span>
          <span
            v-if="status"
            class="inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
            :class="STATUS_CLASS[status.tone]"
          >
            <component :is="status.icon" :size="11" :stroke-width="2.2" aria-hidden="true" />
            {{ status.label }}
          </span>
        </span>
      </button>

      <button
        v-if="canConfirm"
        type="button"
        class="mr-2 size-[44px] lg:size-9 shrink-0 rounded-full bg-muted text-primary flex items-center justify-center hover:bg-primary/15 active:scale-95 transition"
        :aria-label="confirmLabel"
        :title="confirmLabel"
        @click="emit('confirm', transaction)"
      >
        <Check :size="18" :stroke-width="2.4" aria-hidden="true" />
      </button>
    </div>

  </li>
</template>
