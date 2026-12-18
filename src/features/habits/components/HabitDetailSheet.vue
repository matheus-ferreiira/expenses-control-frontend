<script setup lang="ts">
import { computed, ref } from 'vue'
import { Archive, ArchiveRestore, ArrowLeft, CheckCircle2, RotateCcw, Trash2 } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@ui/sheet'
import { ConfirmDialog, InlineText } from '@/components/shared'
import { useToast } from '@/composables/useToast'
import { useHabitStore } from '@/stores/habits'
import type { Habit } from '@/types/habits'
import { firstApiError } from '@/utils/apiError'
import { useHabitDay } from '../composables/useHabitDay'
import { canMark, periodLabel, streakUnit } from '../utils/habitHelpers'
import HabitFieldsCard from './HabitFieldsCard.vue'
import HabitMonthCalendar from './HabitMonthCalendar.vue'

/** Detalhe do hábito: sequência, calendário para marcar dias passados e tudo editável, já salvando. */
const props = defineProps<{
  open: boolean
  habit: Habit | null
  /** YYYY-MM-DD, no fuso do perfil */
  today: string
}>()

const emit = defineEmits<{ 'update:open': [boolean] }>()

const store = useHabitStore()
const toast = useToast()
const { setDay } = useHabitDay()

async function save(patch: Parameters<typeof store.updateHabit>[1]) {
  if (!props.habit) return
  try {
    await store.updateHabit(props.habit.id, patch)
  } catch (e) {
    toast.error(firstApiError(e) ?? 'Não deu para salvar')
  }
}

const numbers = computed(() => {
  const habit = props.habit
  if (!habit) return []
  const { current_streak: now, longest_streak: best, streak_unit: unit } = habit
  return [
    { label: 'Sequência', value: String(now), suffix: streakUnit(now, unit), tone: now > 0 ? 'text-success' : '' },
    { label: 'Recorde', value: String(best), suffix: streakUnit(best, unit), tone: '' },
    // Nunca marcado: 0% pareceria um mês de falhas
    { label: '30 dias', value: best === 0 && habit.completion_rate_30d === 0 ? '—' : `${Math.round(habit.completion_rate_30d)}%`, suffix: '', tone: '' },
  ]
})

const canMarkToday = computed(() => !!props.habit && canMark(props.habit, props.today, props.today))

// ── Arquivar e excluir ───────────────────────────────────────────────────────
const busy = ref(false)
const confirmOpen = ref(false)

async function run(action: () => Promise<unknown>, failure: string): Promise<boolean> {
  busy.value = true
  try {
    await action()
    return true
  } catch {
    toast.error(failure)
    return false
  } finally {
    busy.value = false
  }
}

async function unarchive(id: string) {
  if (await run(() => store.unarchiveHabit(id), 'Não deu para reativar o hábito')) toast.success('Hábito reativado')
}

async function archive() {
  const habit = props.habit
  if (!habit) return
  emit('update:open', false)
  if (!(await run(() => store.archiveHabit(habit.id), 'Não deu para arquivar o hábito'))) return
  toast.success('Hábito arquivado', habit.name, { label: 'Desfazer', onClick: () => void unarchive(habit.id) })
}

async function remove() {
  const habit = props.habit
  if (!habit) return
  const ok = await run(() => store.deleteHabit(habit.id), 'Não deu para excluir o hábito')
  confirmOpen.value = false
  if (!ok) return
  toast.success('Hábito excluído')
  emit('update:open', false)
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent
      side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-w-lg mx-auto max-h-[92dvh] flex flex-col focus:outline-none [&>button]:hidden"
      @open-auto-focus.prevent
    >
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border shrink-0" />

      <template v-if="habit">
        <div class="flex items-center gap-2 px-4 pt-3 pb-4 border-b border-border shrink-0">
          <button
            type="button"
            aria-label="Fechar"
            class="p-1.5 rounded-lg hover:bg-card text-muted-foreground transition-colors"
            @click="emit('update:open', false)"
          >
            <ArrowLeft :size="18" aria-hidden="true" />
          </button>
          <SheetTitle class="flex-1 text-[15px] font-semibold leading-none">
            {{ habit.is_archived ? 'Hábito arquivado' : 'Hábito' }}
          </SheetTitle>
          <SheetDescription class="sr-only">Toque num campo para mudar. Cada mudança já é salva.</SheetDescription>
          <button
            v-if="!habit.is_archived"
            type="button"
            aria-label="Arquivar hábito"
            class="size-9 grid place-items-center rounded-lg hover:bg-card text-muted-foreground transition-colors"
            :disabled="busy"
            @click="archive"
          >
            <Archive :size="16" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Excluir hábito"
            class="size-9 grid place-items-center rounded-lg hover:bg-card text-destructive transition-colors"
            :disabled="busy"
            @click="confirmOpen = true"
          >
            <Trash2 :size="16" aria-hidden="true" />
          </button>
        </div>

        <div :key="habit.id" class="flex-1 overflow-y-auto px-4 py-5 space-y-5">
          <div class="space-y-2">
            <InlineText :value="habit.name" kind="title" :maxlength="255" @save="$event && save({ name: $event })" />
            <InlineText :value="habit.description" kind="notes" @save="save({ description: $event })" />
          </div>

          <div class="rounded-lg bg-card p-4">
            <div class="grid grid-cols-3 gap-2 text-center">
              <div v-for="number in numbers" :key="number.label">
                <p class="text-[10px] text-muted-foreground uppercase tracking-widest">{{ number.label }}</p>
                <p class="mt-1 text-[17px] font-semibold tabular-nums whitespace-nowrap" :class="number.tone">
                  {{ number.value }}
                  <span v-if="number.suffix" class="text-[11px] font-medium text-muted-foreground">{{ number.suffix }}</span>
                </p>
              </div>
            </div>
            <p v-if="periodLabel(habit)" class="mt-3 rounded-md bg-muted px-3 py-2 text-[12px] text-center text-muted-foreground">
              {{ periodLabel(habit) }}
            </p>
          </div>

          <HabitMonthCalendar :habit="habit" :today="today" />

          <HabitFieldsCard :fields="habit" :today="today" autosave @change="save" />
        </div>

        <div class="px-4 pt-3 pb-8 border-t border-border shrink-0">
          <button
            v-if="habit.is_archived"
            type="button"
            class="w-full h-11 rounded-lg text-[14px] font-medium flex items-center justify-center gap-2 bg-primary text-primary-foreground disabled:opacity-40"
            :disabled="busy"
            @click="unarchive(habit.id)"
          >
            <ArchiveRestore :size="16" aria-hidden="true" />
            Reativar hábito
          </button>
          <button
            v-else
            type="button"
            class="w-full h-11 rounded-lg text-[14px] font-medium flex items-center justify-center gap-2 disabled:opacity-40"
            :class="habit.done_today ? 'bg-muted text-foreground' : 'bg-primary text-primary-foreground'"
            :disabled="!canMarkToday"
            @click="setDay(habit.id, today, !habit.done_today)"
          >
            <component :is="habit.done_today ? RotateCcw : CheckCircle2" :size="16" aria-hidden="true" />
            {{ habit.done_today ? 'Desmarcar hoje' : 'Marcar como feito hoje' }}
          </button>
        </div>
      </template>
    </SheetContent>
  </Sheet>

  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="`Excluir “${habit?.name ?? ''}”?`"
    :description="habit?.is_archived
      ? 'O hábito e os dias marcados somem, e não dá para desfazer.'
      : 'O hábito e os dias marcados somem, e não dá para desfazer. Para só dar um tempo, arquive.'"
    confirm-label="Excluir"
    variant="destructive"
    :loading="busy"
    @confirm="remove"
  />
</template>
