<script setup lang="ts">
import { AppNumberStepper } from '@/components/shared'
import type { HabitSchedule } from '@/types/habits'
import { SCHEDULE_LABELS, WEEKDAY_INITIALS, WEEKDAY_NAMES, type HabitRule } from '../utils/habitHelpers'

/** Com que frequência: todo dia, dias fixos da semana ou N vezes por semana ou mês. Só edita o rascunho. */
const props = defineProps<{ modelValue: HabitRule }>()
const emit = defineEmits<{ 'update:modelValue': [value: HabitRule] }>()

const SCHEDULES = Object.keys(SCHEDULE_LABELS) as HabitSchedule[]
const START_TIMES: Partial<Record<HabitSchedule, number>> = { weekly: 3, monthly: 1 }

function setSchedule(schedule: HabitSchedule) {
  if (schedule === props.modelValue.schedule) return
  emit('update:modelValue', {
    ...props.modelValue,
    schedule,
    target_frequency: START_TIMES[schedule] ?? 1,
  })
}

function toggleDay(day: number) {
  const days = props.modelValue.target_days
  emit('update:modelValue', {
    ...props.modelValue,
    target_days: days.includes(day) ? days.filter((d) => d !== day) : [...days, day],
  })
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Frequência">
      <button
        v-for="schedule in SCHEDULES"
        :key="schedule"
        type="button"
        :aria-pressed="modelValue.schedule === schedule"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="modelValue.schedule === schedule
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:text-foreground'"
        @click="setSchedule(schedule)"
      >{{ SCHEDULE_LABELS[schedule] }}</button>
    </div>

    <div v-if="modelValue.schedule === 'weekdays'">
      <p class="text-[11px] text-muted-foreground mb-1.5">Em quais dias?</p>
      <div class="grid grid-cols-7 gap-1" role="group" aria-label="Dias da semana">
        <button
          v-for="(initial, day) in WEEKDAY_INITIALS"
          :key="day"
          type="button"
          :aria-label="WEEKDAY_NAMES[day]"
          :aria-pressed="modelValue.target_days.includes(day)"
          class="h-9 rounded-md text-[12px] font-medium transition-colors"
          :class="modelValue.target_days.includes(day)
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'bg-muted text-muted-foreground hover:text-foreground'"
          @click="toggleDay(day)"
        >{{ initial }}</button>
      </div>
    </div>

    <div v-else-if="modelValue.schedule !== 'daily'" class="flex items-center gap-3">
      <AppNumberStepper
        class="!bg-muted"
        :model-value="modelValue.target_frequency"
        :min="1"
        :max="modelValue.schedule === 'weekly' ? 7 : 31"
        @update:model-value="emit('update:modelValue', { ...modelValue, target_frequency: $event })"
      />
      <span class="text-[13px] text-muted-foreground">
        {{ modelValue.target_frequency === 1 ? 'vez' : 'vezes' }} por
        {{ modelValue.schedule === 'weekly' ? 'semana, em qualquer dia' : 'mês, em qualquer dia' }}
      </span>
    </div>
  </div>
</template>
