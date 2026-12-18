<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { Flame } from 'lucide-vue-next'
import DashboardCardHeader from './DashboardCardHeader.vue'
import DashboardTick from './DashboardTick.vue'
import { ROUTES } from '@/constants/routes'
import { streakLabel } from '@/features/habits/utils/habitHelpers'
import type { DashboardHabit, DashboardHabits } from '@/types/dashboard'

/** Habits due today: the tick marks or unmarks, the name opens it. Only shown while the Hábitos module is on. */
const props = defineProps<{
  habits: DashboardHabits
  busyIds: Set<string>
}>()

const emit = defineEmits<{
  toggle: [habit: DashboardHabit]
}>()

const count = computed(() => (props.habits.total > 0 ? `${props.habits.done}/${props.habits.total}` : null))
</script>

<template>
  <div class="bg-card rounded-lg overflow-hidden">
    <DashboardCardHeader title="Hábitos" :icon="Flame" :count="count" :to="ROUTES.HABITS" />

    <p v-if="habits.total === 0" class="px-4 py-4 text-[13px] text-muted-foreground">
      Nenhum hábito para hoje.
    </p>

    <ul v-else class="divide-y divide-border">
      <li v-for="habit in habits.items" :key="habit.id" class="flex items-center gap-3 px-4 py-2.5">
        <DashboardTick
          :done="habit.done_today"
          :busy="busyIds.has(habit.id)"
          :label="habit.done_today ? `Desmarcar ${habit.name}` : `Marcar ${habit.name}`"
          @toggle="emit('toggle', habit)"
        />
        <RouterLink
          :to="{ name: ROUTES.HABITS, query: { habit: habit.id } }"
          class="min-w-0 flex-1 text-[14px] font-medium truncate hover:opacity-80 transition-opacity"
          :class="habit.done_today ? 'text-muted-foreground' : 'text-foreground'"
        >
          {{ habit.name }}
        </RouterLink>
        <span
          v-if="habit.current_streak > 1"
          class="shrink-0 text-[12px] tabular-nums text-muted-foreground whitespace-nowrap"
        >
          {{ streakLabel(habit.current_streak, habit.streak_unit) }} em sequência
        </span>
      </li>
    </ul>
  </div>
</template>
