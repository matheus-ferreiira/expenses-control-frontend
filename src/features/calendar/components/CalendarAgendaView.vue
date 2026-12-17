<script setup lang="ts">
import { computed } from 'vue'
import { CalendarDays } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { formatDate } from '@/utils/date'
import type { CalendarEvent } from '@/types/calendar'
import { addDaysToKey } from '../utils/calendarHelpers'
import CalendarEventRow from './CalendarEventRow.vue'

/** "Lista": the events of the period grouped by day. */
const props = defineProps<{
  events: CalendarEvent[]
  /** YYYY-MM-DD, first day listed (an event that started earlier appears here) */
  from: string
  today: string
  timeZone: string
  loading?: boolean
}>()

const emit = defineEmits<{
  clickEvent: [event: CalendarEvent]
  create: []
}>()

function dayLabel(day: string): string {
  const date = formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })
  if (day === props.today) return `Hoje, ${date}`
  if (day === addDaysToKey(props.today, 1)) return `Amanhã, ${date}`
  return date
}

const days = computed(() => {
  const byDay = new Map<string, CalendarEvent[]>()
  for (const event of props.events) {
    const day = event.start_day < props.from ? props.from : event.start_day
    byDay.set(day, [...(byDay.get(day) ?? []), event])
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, events]) => ({ day, label: dayLabel(day), events }))
})
</script>

<template>
  <div class="bg-card rounded-lg overflow-hidden">
    <div v-if="loading" class="divide-y divide-border" aria-label="Carregando eventos">
      <div v-for="i in 5" :key="i" class="flex items-center gap-3 px-4 py-3.5">
        <Skeleton class="h-3 w-10 shrink-0" />
        <Skeleton class="size-2 rounded-full shrink-0" />
        <Skeleton class="h-3.5 flex-1" />
      </div>
    </div>

    <div v-else-if="days.length === 0" class="flex flex-col items-center px-6 py-12 text-center">
      <span class="size-12 rounded-2xl bg-muted grid place-items-center">
        <CalendarDays :size="20" class="text-muted-foreground" aria-hidden="true" />
      </span>
      <p class="mt-3 text-[15px] font-semibold">Nada marcado</p>
      <p class="mt-1 text-[13px] text-muted-foreground">Os eventos deste período aparecem aqui.</p>
      <button
        type="button"
        class="mt-4 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground hover:brightness-110"
        @click="emit('create')"
      >
        Criar evento
      </button>
    </div>

    <div v-else class="divide-y divide-border">
      <section v-for="group in days" :key="group.day" class="pb-1">
        <h3
          class="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-widest"
          :class="group.day === today ? 'text-primary' : 'text-muted-foreground'"
        >
          {{ group.label }}
        </h3>
        <CalendarEventRow
          v-for="event in group.events"
          :key="event.id"
          :event="event"
          :day="group.day"
          :time-zone="timeZone"
          @open="emit('clickEvent', $event)"
        />
      </section>
    </div>
  </div>
</template>
