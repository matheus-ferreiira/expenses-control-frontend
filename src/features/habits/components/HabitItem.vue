<script setup lang="ts">
import { computed } from 'vue'
import { Flame } from 'lucide-vue-next'
import { weekdayOfKey } from '@/features/calendar/utils/calendarHelpers'
import { findIcon } from '@/lib/icons'
import type { Habit } from '@/types/habits'
import {
  WEEKDAY_INITIALS,
  canMark,
  hasLogOn,
  isScheduledOn,
  lastSevenDays,
  longDay,
  periodLabel,
  ruleLabel,
  shortDate,
  streakLabel,
} from '../utils/habitHelpers'
import HabitDay from './HabitDay.vue'

/**
 * Linha do hábito: nome, frequência e sequência, com os últimos 7 dias para marcar (hoje é o último, com
 * contorno verde). Tocar no nome abre o detalhe.
 */
const props = defineProps<{
  habit: Habit
  /** YYYY-MM-DD, no fuso do perfil */
  today: string
}>()

const emit = defineEmits<{
  open: [habit: Habit]
  toggle: [date: string]
}>()

const icon = computed(() => (props.habit.icon ? findIcon(props.habit.icon)?.component : undefined))

const detail = computed(() => {
  const { habit } = props
  if (habit.start_date && habit.start_date > props.today) return `Começa em ${shortDate(habit.start_date)}`
  return periodLabel(habit) ?? ruleLabel(habit)
})

const days = computed(() =>
  lastSevenDays(props.today).map((date) => ({
    date,
    text: WEEKDAY_INITIALS[weekdayOfKey(date) as 0],
    label: `${props.habit.name}: ${date === props.today ? 'hoje' : longDay(date)}`,
    done: hasLogOn(props.habit, date),
    due: isScheduledOn(props.habit, date),
    today: date === props.today,
    disabled: !canMark(props.habit, date, props.today),
  })),
)
</script>

<template>
  <li class="px-4 pt-3 pb-2 @xl:py-2 flex flex-col @xl:flex-row @xl:items-center gap-x-4 gap-y-1.5">
    <button
      type="button"
      class="min-w-0 flex-1 flex items-center gap-3 text-left rounded-md hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      @click="emit('open', habit)"
    >
      <span class="min-w-0 flex-1">
        <span class="flex items-center gap-1.5 text-[14px] font-medium text-foreground">
          <component
            :is="icon"
            v-if="icon"
            :size="15"
            class="shrink-0"
            :style="{ color: habit.color ?? undefined }"
            aria-hidden="true"
          />
          <span class="truncate">{{ habit.name }}</span>
        </span>
        <span class="block truncate text-[12px] text-muted-foreground">{{ detail }}</span>
      </span>

      <span
        v-if="habit.current_streak > 0"
        class="shrink-0 inline-flex items-center gap-1 text-[12px] tabular-nums text-muted-foreground"
      >
        <Flame :size="13" class="text-accent-orange" aria-hidden="true" />
        <span class="sr-only">Sequência de</span>
        {{ streakLabel(habit.current_streak, habit.streak_unit) }}
      </span>
    </button>

    <div class="grid grid-cols-7 -mx-1 @xl:mx-0 @xl:w-72 shrink-0" role="group" :aria-label="`Últimos 7 dias de ${habit.name}`">
      <HabitDay v-for="{ date, ...day } in days" :key="date" v-bind="day" @toggle="emit('toggle', date)" />
    </div>
  </li>
</template>
