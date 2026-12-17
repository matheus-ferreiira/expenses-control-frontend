<script setup lang="ts">
import { computed } from 'vue'
import { Plus } from 'lucide-vue-next'
import { formatDate } from '@/utils/date'
import type { CalendarDay, CalendarEvent, CalendarWeek } from '@/types/calendar'
import { eventColor } from '../utils/calendarHelpers'
import CalendarEventRow from './CalendarEventRow.vue'

/** The month on the phone: dots on the days and, below, the events of the chosen day. */
const props = defineProps<{
  weeks: CalendarWeek[]
  /** YYYY-MM-DD */
  selected: string
  today: string
  timeZone: string
}>()

const emit = defineEmits<{
  'update:selected': [day: string]
  clickEvent: [event: CalendarEvent]
  create: [day: string]
}>()

const MAX_DOTS = 3
const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

const selectedDay = computed(() => props.weeks.flat().find((day) => day.key === props.selected))
const selectedTitle = computed(() => formatDate(props.selected, { weekday: 'long', day: 'numeric', month: 'long' }))

function dayLabel(day: CalendarDay): string {
  const date = formatDate(day.key, { day: 'numeric', month: 'long' })
  const count = day.events.length
  return count ? `${date}, ${count} ${count === 1 ? 'evento' : 'eventos'}` : date
}
</script>

<template>
  <div class="space-y-3">
    <div class="bg-card rounded-lg p-2">
      <div class="grid grid-cols-7" aria-hidden="true">
        <span
          v-for="(day, i) in WEEKDAYS"
          :key="i"
          class="py-1.5 text-center text-[11px] font-semibold text-muted-foreground"
        >{{ day }}</span>
      </div>
      <div class="grid grid-cols-7 gap-y-0.5">
        <button
          v-for="day in weeks.flat()"
          :key="day.key"
          type="button"
          class="h-12 rounded-md flex flex-col items-center justify-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-primary"
          :class="day.key === selected && 'bg-primary/15'"
          :aria-pressed="day.key === selected"
          :aria-label="dayLabel(day)"
          @click="emit('update:selected', day.key)"
        >
          <span
            class="size-6 grid place-items-center rounded-full text-[13px] tabular-nums"
            :class="day.isToday
              ? 'bg-primary text-primary-foreground font-semibold'
              : day.isCurrentMonth
                ? 'text-foreground'
                : 'text-muted-foreground'"
          >{{ day.date.getDate() }}</span>
          <span class="flex h-1.5 gap-0.5">
            <span
              v-for="event in day.events.slice(0, MAX_DOTS)"
              :key="event.id"
              class="size-1.5 rounded-full"
              :style="{ backgroundColor: eventColor(event.color) }"
            />
          </span>
        </button>
      </div>
    </div>

    <section class="bg-card rounded-lg overflow-hidden">
      <h3
        class="px-4 py-3 border-b border-border text-[11px] font-semibold uppercase tracking-widest"
        :class="selected === today ? 'text-primary' : 'text-muted-foreground'"
      >
        {{ selectedTitle }}
      </h3>
      <div class="divide-y divide-border">
        <p v-if="!selectedDay?.events.length" class="px-4 py-3 text-[13px] text-muted-foreground">Nada marcado.</p>
        <CalendarEventRow
          v-for="event in selectedDay?.events ?? []"
          :key="event.id"
          :event="event"
          :day="selected"
          :time-zone="timeZone"
          @open="emit('clickEvent', $event)"
        />
        <button
          type="button"
          class="w-full flex items-center justify-center gap-1.5 py-2.5 text-[12px] font-medium text-primary hover:bg-muted/50"
          @click="emit('create', selected)"
        >
          <Plus :size="14" aria-hidden="true" />
          Criar neste dia
        </button>
      </div>
    </section>
  </div>
</template>
