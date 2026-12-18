<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useToast } from '@/composables/useToast'
import { addDaysToKey, weekdayOfKey } from '@/features/calendar/utils/calendarHelpers'
import MonthNavigator from '@/features/finance/components/MonthNavigator.vue'
import { addMonths } from '@/features/finance/utils/financeHelpers'
import { habitsApi } from '@/services/api/habits'
import type { Habit } from '@/types/habits'
import { useHabitDay } from '../composables/useHabitDay'
import { canMark, hasLogOn, isScheduledOn, longDay } from '../utils/habitHelpers'
import HabitDay from './HabitDay.vue'

/** O mês do hábito; tocar num dia marca ou desmarca. A semana começa na segunda, como na meta semanal. */
const props = defineProps<{
  habit: Habit
  /** YYYY-MM-DD, no fuso do perfil */
  today: string
}>()

const toast = useToast()
const { setDay } = useHabitDay()

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
/** O hábito já vem com os últimos 90 dias; antes disso o calendário busca, até 2 anos */
const LOADED_DAYS = 90
const HISTORY_DAYS = 730

const currentMonth = computed(() => props.today.slice(0, 7))
const month = ref(currentMonth.value)

// ── Dias mais antigos ────────────────────────────────────────────────────────
const recentFrom = computed(() => addDaysToKey(props.today, 1 - LOADED_DAYS))
const historyFrom = computed(() => addDaysToKey(props.today, 1 - HISTORY_DAYS))
/** null enquanto não foi buscado */
const older = ref<Set<string> | null>(null)

watch(month, async (value) => {
  if (`${value}-01` >= recentFrom.value || older.value) return
  try {
    const entries = await habitsApi.heatmap(props.habit.id, HISTORY_DAYS)
    older.value = new Set(entries.filter((e) => e.count > 0).map((e) => e.date))
  } catch {
    toast.error('Não deu para carregar os meses anteriores')
  }
})

const isRecent = (date: string) => date >= recentFrom.value
const isKnown = (date: string) => isRecent(date) || (older.value !== null && date >= historyFrom.value)
const isDone = (date: string) => (isRecent(date) ? hasLogOn(props.habit, date) : !!older.value?.has(date))

function markOlder(date: string, done: boolean) {
  const next = new Set(older.value)
  if (done) next.add(date)
  else next.delete(date)
  older.value = next
}

async function toggle(date: string) {
  const done = !isDone(date)
  if (isRecent(date)) return void setDay(props.habit.id, date, done)
  markOlder(date, done)
  if (!(await setDay(props.habit.id, date, done))) markOlder(date, !done)
}

// ── Grade ────────────────────────────────────────────────────────────────────
const blanks = computed(() => (weekdayOfKey(`${month.value}-01`) + 6) % 7)

const days = computed(() => {
  const [year, m] = month.value.split('-').map(Number) as [number, number]
  return Array.from({ length: new Date(year, m, 0).getDate() }, (_, i) => {
    const date = `${month.value}-${String(i + 1).padStart(2, '0')}`
    return {
      date,
      text: i + 1,
      label: date === props.today ? `Hoje, ${longDay(date)}` : longDay(date),
      done: isDone(date),
      due: isScheduledOn(props.habit, date),
      today: date === props.today,
      disabled: !canMark(props.habit, date, props.today) || !isKnown(date),
    }
  })
})
</script>

<template>
  <section class="rounded-lg bg-card px-2 pt-1 pb-3" aria-label="Dias feitos">
    <MonthNavigator
      class="justify-center"
      :month="month"
      :is-current-month="month === currentMonth"
      @prev="month = addMonths(month, -1)"
      @next="month = addMonths(month, 1)"
      @reset="month = currentMonth"
      @select-month="month = $event"
    />

    <div class="grid grid-cols-7" aria-hidden="true">
      <span v-for="(day, i) in WEEKDAYS" :key="i" class="py-1 text-center text-[11px] font-semibold text-muted-foreground">{{ day }}</span>
    </div>
    <div class="grid grid-cols-7">
      <span v-for="i in blanks" :key="`blank-${i}`" />
      <HabitDay v-for="{ date, ...day } in days" :key="date" v-bind="day" @toggle="toggle(date)" />
    </div>
    <p class="px-2 pt-2 text-[11px] text-muted-foreground">Toque num dia para marcar ou desmarcar.</p>
  </section>
</template>
