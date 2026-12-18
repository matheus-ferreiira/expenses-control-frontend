<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, Flame } from 'lucide-vue-next'
import type { Habit } from '@/types/habits'
import { bestStreak, longDay, streakUnit } from '../utils/habitHelpers'

/** Resumo do dia, no formato do MonthSummaryCard: data, três números, barra e uma frase. */
const props = defineProps<{
  habits: Habit[]
  /** YYYY-MM-DD, no fuso do perfil */
  today: string
}>()

const dateLabel = computed(() => {
  const label = longDay(props.today)
  return label.charAt(0).toUpperCase() + label.slice(1)
})

const due = computed(() => props.habits.filter((h) => h.due_today))
const done = computed(() => due.value.filter((h) => h.done_today).length)
const left = computed(() => due.value.length - done.value)
const percent = computed(() => (due.value.length ? Math.round((done.value / due.value.length) * 100) : 0))
const streak = computed(() => bestStreak(props.habits))

const status = computed(() => {
  if (due.value.length === 0) return 'Nenhum hábito para hoje'
  if (left.value === 0) return 'Tudo feito por hoje'
  return left.value === 1 ? 'Falta 1 hábito para fechar o dia' : `Faltam ${left.value} hábitos para fechar o dia`
})
const complete = computed(() => due.value.length > 0 && left.value === 0)
</script>

<template>
  <div class="bg-card rounded-lg p-4">
    <p class="text-center text-[15px] font-semibold text-foreground mb-3">{{ dateLabel }}</p>

    <div class="grid grid-cols-3 gap-2 text-center">
      <div>
        <p class="text-[10px] text-muted-foreground uppercase tracking-widest">Para hoje</p>
        <p class="text-[17px] font-semibold text-foreground tabular-nums mt-1">{{ due.length }}</p>
      </div>
      <div>
        <p class="text-[10px] text-muted-foreground uppercase tracking-widest">Feitos</p>
        <p class="text-[17px] font-semibold text-success tabular-nums mt-1">{{ done }}</p>
      </div>
      <div>
        <p class="text-[10px] text-muted-foreground uppercase tracking-widest">Sequência</p>
        <p class="text-[17px] font-semibold text-foreground tabular-nums mt-1 whitespace-nowrap">
          {{ streak?.count ?? 0 }}
          <span v-if="streak" class="text-[11px] font-medium text-muted-foreground">{{ streakUnit(streak.count, streak.unit) }}</span>
        </p>
      </div>
    </div>

    <div
      v-if="due.length > 0"
      class="mt-3 h-1.5 bg-muted rounded-full overflow-hidden"
      role="progressbar"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-label="Hábitos feitos hoje"
    >
      <div class="h-full rounded-full bg-primary transition-all duration-700" :style="{ width: `${percent}%` }" />
    </div>

    <p
      class="mt-3 flex items-center gap-2 rounded-md px-2.5 py-2 text-[12px] font-medium bg-muted"
      :class="complete ? 'text-success' : 'text-muted-foreground'"
    >
      <component :is="complete ? CheckCircle2 : Flame" :size="14" class="shrink-0" aria-hidden="true" />
      {{ status }}
    </p>
  </div>
</template>
