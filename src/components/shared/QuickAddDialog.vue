<script setup lang="ts">
import { ref, computed, reactive, watch } from 'vue'
import { useUiStore } from '@/stores/ui'
import { useTaskStore } from '@/stores/tasks'
import { useHabitStore } from '@/stores/habits'
import { useCalendarStore } from '@/stores/calendar'
import { useUserTimeZone } from '@/features/calendar/composables/useUserTimeZone'
import { addMinutesToInput, zonedInputToIso } from '@/features/calendar/utils/calendarHelpers'
import { useShoppingSessionStore } from '@/stores/shoppingSessions'
import { useShoppingItemStore } from '@/stores/shoppingItems'
import { useFrequentItems } from '@/features/purchases/composables/useFrequentItems'
import { useToast } from '@/composables/useToast'
import { useTransactionFormLauncher } from '@/composables/useTransactionFormLauncher'
import { useQuickAdd, type QuickAddAction } from '@/composables/useQuickAdd'
import { useAuthStore } from '@/stores/auth'
import type { ModuleKey } from '@/constants/modules'
import { Sheet, SheetContent } from '@ui/sheet'
import {
  CheckSquare, TrendingDown, TrendingUp, Repeat, CalendarPlus,
  ArrowLeft, Loader2, Check, ArrowLeftRight, ShoppingCart, Plus,
} from 'lucide-vue-next'
import { findIcon } from '@/lib/icons'
import { isCompletedToday } from '@/features/habits/utils/habitHelpers'
import { DatePicker } from '@/components/ui/date-picker'
import type { TransactionType } from '@/types/finance'

type QuickAction = QuickAddAction

const ui = useUiStore()
const auth = useAuthStore()
const { takeRequestedAction } = useQuickAdd()
const taskStore = useTaskStore()
const habitStore = useHabitStore()
const calendarStore = useCalendarStore()
const timeZone = useUserTimeZone()
const shoppingStore = useShoppingSessionStore()
const shoppingItemStore = useShoppingItemStore()
const toast = useToast()
const { openTransactionForm } = useTransactionFormLauncher()

const open = computed({
  get: () => ui.quickAddOpen,
  set: (v) => (ui.quickAddOpen = v),
})

const action = ref<QuickAction | null>(null)
const submitting = ref(false)

let resetTimer: ReturnType<typeof setTimeout> | undefined

watch(open, (val) => {
  if (!val) {
    // Fechou por qualquer caminho (Esc, toque fora, arrastar, concluir): a próxima abertura
    // começa no menu, não no último formulário
    resetTimer = setTimeout(resetAll, 300)
    return
  }
  clearTimeout(resetTimer)
  if (auth.moduleEnabled('habits') && !habitStore.habits.length) habitStore.fetchHabits()
  // Aberto já num formulário (ex.: "Nova tarefa" na busca)
  const requested = takeRequestedAction()
  if (requested && visibleActions.value.some((a) => a.id === requested)) selectAction(requested)
})

function selectAction(a: QuickAction) {
  if (a === 'expense' || a === 'income' || a === 'transfer') {
    open.value = false
    setTimeout(() => openTransactionForm({ type: a as TransactionType }), 220)
    return
  }
  if (a === 'shopping') {
    ensureShoppingSession()
    loadFrequent()
  }
  action.value = a
}

function goBack() {
  action.value = null
}

function close() {
  open.value = false
}

function resetAll() {
  action.value = null
  resetTaskForm()
  resetEventForm()
  resetShoppingForm()
  selectedHabits.value = new Set()
}

// ── Task form ────────────────────────────────────────────────────────────────

const taskForm = reactive({
  title: '',
  due_date: null as string | null,
})

function resetTaskForm() {
  taskForm.title = ''
  taskForm.due_date = null
}

async function submitTask() {
  if (!taskForm.title.trim()) {
    toast.error('Informe o título da tarefa')
    return
  }
  submitting.value = true
  try {
    await taskStore.createTask({
      title: taskForm.title.trim(),
      ...(taskForm.due_date ? { due_date: taskForm.due_date } : {}),
    })
    toast.success('Tarefa criada')
    close()
  } catch {
    toast.error('Erro ao criar tarefa')
  } finally {
    submitting.value = false
  }
}

// ── Habit toggle form ────────────────────────────────────────────────────────

const selectedHabits = ref<Set<string>>(new Set())

const todayActiveHabits = computed(() =>
  habitStore.habits.filter((h) => h.is_active).slice(0, 8),
)

function toggleHabit(id: string) {
  const habit = habitStore.habits.find((h) => h.id === id)
  if (habit && isCompletedToday(habit)) return
  if (selectedHabits.value.has(id)) selectedHabits.value.delete(id)
  else selectedHabits.value.add(id)
}

async function submitHabits() {
  if (selectedHabits.value.size === 0) {
    close()
    return
  }
  submitting.value = true
  try {
    await Promise.all([...selectedHabits.value].map((id) => habitStore.optimisticLog(id)))
    toast.success('Hábitos registrados')
    selectedHabits.value = new Set()
    close()
  } catch {
    toast.error('Erro ao registrar hábitos')
  } finally {
    submitting.value = false
  }
}

// ── Shopping item form ───────────────────────────────────────────────────────
// Captura em 2 toques: sem lista ativa, cria uma automaticamente — o dialog de
// nomear lista era a barreira que fazia o bloco de notas ganhar.

const shoppingName = ref('')
const shoppingAdded = ref(0)
const ensuringSession = ref(false)

// Frequentes do histórico — chips de 1 toque, filtram conforme digita
const { loadFrequent, suggestions: frequentSuggestions } = useFrequentItems({
  query: shoppingName,
  existingNames: () => shoppingStore.activeSession?.items.map((i) => i.name) ?? [],
  limit: 6,
})

function resetShoppingForm() {
  shoppingName.value = ''
  shoppingAdded.value = 0
}

async function ensureShoppingSession() {
  if (shoppingStore.activeSession) return
  ensuringSession.value = true
  try {
    await shoppingStore.fetchSessions()
    if (!shoppingStore.activeSession) {
      const label = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date())
      await shoppingStore.createSession(`Mercado ${label}`)
    }
  } catch {
    toast.error('Erro ao preparar a lista de compras')
  } finally {
    ensuringSession.value = false
  }
}

async function submitShoppingItem() {
  const name = shoppingName.value.trim()
  if (!name || submitting.value) return
  if (!shoppingStore.activeSession) {
    await ensureShoppingSession()
    if (!shoppingStore.activeSession) return
  }
  submitting.value = true
  try {
    await shoppingItemStore.addItem(shoppingStore.activeSession.id, {
      name,
      category: null,
      price: null,
    })
    shoppingAdded.value++
    shoppingName.value = ''
  } catch {
    toast.error('Erro ao adicionar item')
  } finally {
    submitting.value = false
  }
}

function finishShoppingAdd() {
  if (shoppingAdded.value > 0) {
    toast.success(`${shoppingAdded.value} ${shoppingAdded.value === 1 ? 'item adicionado' : 'itens adicionados'} à lista`)
  }
  close()
}

// ── Event form ───────────────────────────────────────────────────────────────

const eventForm = reactive({
  title: '',
  start_date: new Date().toLocaleDateString('en-CA'),
  /** HH:mm; empty = all day */
  time: '',
})

function resetEventForm() {
  eventForm.title = ''
  eventForm.start_date = new Date().toLocaleDateString('en-CA')
  eventForm.time = ''
}

async function submitEvent() {
  if (!eventForm.title.trim()) {
    toast.error('Informe o título do evento')
    return
  }
  submitting.value = true
  try {
    const { start_date: day, time } = eventForm
    const start = `${day}T${time}`
    await calendarStore.createEvent({
      title: eventForm.title.trim(),
      // With a time it lasts one hour; without it, a plain date for the whole day
      start_date: time ? zonedInputToIso(start, timeZone.value) : day,
      end_date: time ? zonedInputToIso(addMinutesToInput(start, 60), timeZone.value) : day,
      is_all_day: !time,
    })
    toast.success('Evento criado')
    close()
  } catch {
    toast.error('Erro ao criar evento')
  } finally {
    submitting.value = false
  }
}

// Chips cinza sólido + cor do módulo SÓ no ícone (lei do design system — sem tint /N).
// Finanças primeiro (módulo principal); opções de módulos ocultos não aparecem.
const QUICK_ACTIONS: {
  id: QuickAction
  label: string
  desc: string
  icon: typeof CheckSquare
  bgClass: string
  iconClass: string
  module: ModuleKey | null
}[] = [
  { id: 'expense', label: 'Nova despesa', desc: 'Registre um gasto', icon: TrendingDown, bgClass: 'bg-muted', iconClass: 'text-destructive', module: null },
  { id: 'income', label: 'Nova receita', desc: 'Registre uma entrada', icon: TrendingUp, bgClass: 'bg-muted', iconClass: 'text-success', module: null },
  { id: 'transfer', label: 'Transferência', desc: 'Mover entre contas', icon: ArrowLeftRight, bgClass: 'bg-muted', iconClass: 'text-muted-foreground', module: null },
  { id: 'task', label: 'Nova tarefa', desc: 'Item para sua lista', icon: CheckSquare, bgClass: 'bg-muted', iconClass: 'text-accent-blue', module: 'tasks' },
  { id: 'event', label: 'Novo evento', desc: 'Adicionar à agenda', icon: CalendarPlus, bgClass: 'bg-muted', iconClass: 'text-accent-violet', module: 'calendar' },
  { id: 'shopping', label: 'Item de compra', desc: 'Adicionar à lista do mercado', icon: ShoppingCart, bgClass: 'bg-muted', iconClass: 'text-accent-lime', module: 'purchases' },
  { id: 'habit', label: 'Marcar hábito', desc: 'Concluir hábito de hoje', icon: Repeat, bgClass: 'bg-muted', iconClass: 'text-accent-orange', module: 'habits' },
]

const visibleActions = computed(() =>
  QUICK_ACTIONS.filter((a) => a.module === null || auth.moduleEnabled(a.module)),
)
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-h-[92vh] overflow-y-auto [&>button]:hidden">
      <!-- Drag handle -->
      <div class="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-border" />

      <!-- ── Action menu ── -->
      <template v-if="!action">
        <div class="px-5 pt-2 pb-3">
          <p class="text-[15px] font-semibold">Adicionar rápido</p>
          <p class="text-[12px] text-muted-foreground mt-0.5">O que você quer registrar agora?</p>
        </div>
        <ul class="px-2 pb-6 divide-y divide-border">
          <li v-for="a in visibleActions" :key="a.id">
            <button
              class="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left min-h-[56px] transition-colors hover:bg-muted"
              @click="selectAction(a.id)">
              <span class="size-10 rounded-lg grid place-items-center shrink-0" :class="a.bgClass">
                <component :is="a.icon" :size="20" :class="a.iconClass" />
              </span>
              <span class="flex-1 min-w-0">
                <span class="block text-[13px] font-medium">{{ a.label }}</span>
                <span class="block text-[11px] text-muted-foreground">{{ a.desc }}</span>
              </span>
            </button>
          </li>
        </ul>
      </template>

      <!-- ── Task Form ── -->
      <template v-else-if="action === 'task'">
        <form class="flex flex-col" @submit.prevent="submitTask">
          <header class="flex items-center gap-2 px-3 pt-1 pb-3 border-b border-border sticky top-0 bg-background z-10">
            <button type="button" class="size-9 grid place-items-center rounded-md hover:bg-card text-muted-foreground"
              @click="goBack">
              <ArrowLeft :size="16" />
            </button>
            <h3 class="text-[13px] font-semibold">Nova tarefa</h3>
          </header>
          <div class="px-5 py-4 space-y-4">
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Título</p>
              <input v-model="taskForm.title" autofocus placeholder="O que precisa ser feito?"
                class="w-full h-11 px-3 rounded-lg bg-card focus:border-border outline-none text-[13px]" />
            </div>
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Data
                (opcional)</p>
              <DatePicker v-model="taskForm.due_date" />
            </div>
          </div>
          <div class="sticky bottom-0 bg-background border-t border-border px-4 py-3">
            <button type="submit"
              class="w-full h-12 rounded-lg font-semibold text-[13px] bg-primary text-primary-foreground flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              :disabled="submitting">
              <Loader2 v-if="submitting" :size="14" class="animate-spin" />
              <Check v-else :size="14" />
              Criar tarefa
            </button>
          </div>
        </form>
      </template>

      <!-- ── Habit Toggle Form ── -->
      <template v-else-if="action === 'habit'">
        <form class="flex flex-col" @submit.prevent="submitHabits">
          <header class="flex items-center gap-2 px-3 pt-1 pb-3 border-b border-border sticky top-0 bg-background z-10">
            <button type="button" class="size-9 grid place-items-center rounded-md hover:bg-card text-muted-foreground"
              @click="goBack">
              <ArrowLeft :size="16" />
            </button>
            <h3 class="text-[13px] font-semibold">Marcar hábito de hoje</h3>
          </header>
          <div class="px-5 py-2">
            <p v-if="todayActiveHabits.length === 0" class="text-[13px] text-muted-foreground py-6 text-center">
              Nenhum hábito ativo encontrado.
            </p>
            <ul v-else class="divide-y divide-border">
              <li v-for="habit in todayActiveHabits" :key="habit.id">
                <label
                  class="flex items-center gap-3 py-3 min-h-[56px]"
                  :class="isCompletedToday(habit) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'"
                >
                  <div class="size-5 rounded border-2 flex items-center justify-center shrink-0 transition-all" :class="selectedHabits.has(habit.id)
                    ? 'bg-primary border-primary'
                    : 'border-border'" @click="toggleHabit(habit.id)">
                    <Check v-if="selectedHabits.has(habit.id)" :size="12" class="text-primary-foreground" />
                  </div>
                  <span class="flex items-center justify-center w-7 h-7 rounded-md shrink-0 bg-muted"
                    :style="{ color: habit.color ?? 'hsl(var(--muted-foreground))' }">
                    <component :is="habit.icon && findIcon(habit.icon) ? findIcon(habit.icon)!.component : null"
                      v-if="habit.icon && findIcon(habit.icon)" :size="14" />
                  </span>
                  <span class="text-[13px] flex-1">{{ habit.name }}</span>
                  <span v-if="isCompletedToday(habit)" class="text-[10px] text-success">✓ hoje</span>
                </label>
              </li>
            </ul>
          </div>
          <div class="sticky bottom-0 bg-background border-t border-border px-4 py-3">
            <button type="submit"
              class="w-full h-12 rounded-lg font-semibold text-[13px] bg-primary text-primary-foreground flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              :disabled="submitting">
              <Loader2 v-if="submitting" :size="14" class="animate-spin" />
              Confirmar
            </button>
          </div>
        </form>
      </template>

      <!-- ── Shopping Item Form ── -->
      <template v-else-if="action === 'shopping'">
        <form class="flex flex-col" @submit.prevent="submitShoppingItem">
          <header class="flex items-center gap-2 px-3 pt-1 pb-3 border-b border-border sticky top-0 bg-background z-10">
            <button type="button" class="size-9 grid place-items-center rounded-md hover:bg-card text-muted-foreground"
              @click="goBack">
              <ArrowLeft :size="16" />
            </button>
            <div class="flex-1 min-w-0">
              <h3 class="text-[13px] font-semibold">Item de compra</h3>
              <p class="text-[11px] text-muted-foreground truncate">
                <template v-if="ensuringSession">Preparando lista…</template>
                <template v-else-if="shoppingStore.activeSession">Lista: {{ shoppingStore.activeSession.title }}</template>
              </p>
            </div>
          </header>
          <div class="px-5 py-4 space-y-3">
            <div class="flex gap-2">
              <input
                v-model="shoppingName"
                autofocus
                placeholder="Sabão, papel higiênico, café..."
                class="flex-1 h-12 px-4 rounded-xl bg-card focus:border-primary outline-none text-[15px] transition-colors placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                class="size-12 rounded-xl bg-primary flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-40 shrink-0"
                :disabled="submitting || ensuringSession || !shoppingName.trim()"
              >
                <Loader2 v-if="submitting" :size="16" class="animate-spin text-primary-foreground" />
                <Plus v-else :size="18" class="text-primary-foreground" />
              </button>
            </div>
            <!-- Frequentes — 1 toque adiciona -->
            <div v-if="frequentSuggestions.length > 0" class="overflow-x-auto scrollbar-none">
              <div class="flex items-center gap-1.5 w-max">
                <button
                  v-for="s in frequentSuggestions"
                  :key="s.name"
                  type="button"
                  class="h-8 px-3 rounded-full text-[12px] font-medium whitespace-nowrap bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0 disabled:opacity-40"
                  :disabled="submitting || ensuringSession"
                  @click="shoppingName = s.name; submitShoppingItem()"
                >
                  + {{ s.name }}
                </button>
              </div>
            </div>

            <p v-if="shoppingAdded > 0" class="text-[12px] text-primary font-medium">
              ✓ {{ shoppingAdded }} {{ shoppingAdded === 1 ? 'item adicionado' : 'itens adicionados' }} — continue digitando ou conclua
            </p>
          </div>
          <div class="sticky bottom-0 bg-background border-t border-border px-4 py-3">
            <button type="button"
              class="w-full h-12 rounded-lg font-semibold text-[13px] bg-primary text-primary-foreground flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              @click="finishShoppingAdd">
              <Check :size="14" />
              Concluir
            </button>
          </div>
        </form>
      </template>

      <!-- ── Event Form ── -->
      <template v-else-if="action === 'event'">
        <form class="flex flex-col" @submit.prevent="submitEvent">
          <header class="flex items-center gap-2 px-3 pt-1 pb-3 border-b border-border sticky top-0 bg-background z-10">
            <button type="button" class="size-9 grid place-items-center rounded-md hover:bg-card text-muted-foreground"
              @click="goBack">
              <ArrowLeft :size="16" />
            </button>
            <h3 class="text-[13px] font-semibold">Novo evento</h3>
          </header>
          <div class="px-5 py-4 space-y-4">
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Título</p>
              <input v-model="eventForm.title" autofocus placeholder="Reunião, almoço, dentista..."
                class="w-full h-11 px-3 rounded-lg bg-card focus:border-border outline-none text-[13px]" />
            </div>
            <div>
              <p class="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Data</p>
              <DatePicker :model-value="eventForm.start_date" @update:model-value="$event && (eventForm.start_date = $event)" />
            </div>
            <div>
              <label for="quick-event-time" class="block text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1">Hora (opcional)</label>
              <input id="quick-event-time" v-model="eventForm.time" type="time"
                class="w-full h-10 px-3 rounded-lg bg-card outline-none text-[14px] tabular-nums [color-scheme:dark] focus-visible:ring-2 focus-visible:ring-primary" />
              <p class="mt-1 text-[11px] text-muted-foreground">Sem hora, vale para o dia todo. Repetição e outros detalhes ficam na Agenda.</p>
            </div>
          </div>
          <div class="sticky bottom-0 bg-background border-t border-border px-4 py-3">
            <button type="submit"
              class="w-full h-12 rounded-lg font-semibold text-[13px] bg-primary text-primary-foreground flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              :disabled="submitting">
              <Loader2 v-if="submitting" :size="14" class="animate-spin" />
              Criar evento
            </button>
          </div>
        </form>
      </template>
    </SheetContent>
  </Sheet>
</template>
