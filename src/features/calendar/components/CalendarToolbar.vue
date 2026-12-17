<script setup lang="ts">
import { computed } from 'vue'
import MonthNavigator from '@/features/finance/components/MonthNavigator.vue'
import type { ViewMode } from '@/types/calendar'

/** Period navigation and view switch. The week grid needs width, so the phone has only Lista and Mês. */
const props = defineProps<{
  /** YYYY-MM */
  month: string
  /** Text when the period is not the month itself ("13 – 19 de dez. de 2026") */
  label?: string
  viewMode: ViewMode
  isCurrent: boolean
  desktop: boolean
}>()

const emit = defineEmits<{
  prev: []
  next: []
  today: []
  selectMonth: [month: string]
  'update:viewMode': [mode: ViewMode]
}>()

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: 'week', label: 'Semana' },
  { id: 'month', label: 'Mês' },
  { id: 'agenda', label: 'Lista' },
]
const views = computed(() =>
  props.desktop ? VIEWS : VIEWS.filter((v) => v.id !== 'week').reverse(),
)
</script>

<template>
  <div class="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
    <MonthNavigator
      class="-ml-3 lg:-ml-2"
      :month="month"
      :label="label"
      :unit="viewMode === 'week' ? 'week' : 'month'"
      :is-current-month="isCurrent"
      @prev="emit('prev')"
      @next="emit('next')"
      @reset="emit('today')"
      @select-month="emit('selectMonth', $event)"
    />
    <div class="flex gap-1 rounded-lg bg-muted p-1 lg:w-72" role="group" aria-label="Como ver a agenda">
      <button
        v-for="view in views"
        :key="view.id"
        type="button"
        :aria-pressed="viewMode === view.id"
        class="flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors"
        :class="viewMode === view.id ? 'bg-primary/15 text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'"
        @click="emit('update:viewMode', view.id)"
      >{{ view.label }}</button>
    </div>
  </div>
</template>
