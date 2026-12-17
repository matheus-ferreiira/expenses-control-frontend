<script setup lang="ts">
import type { CalendarDay, CalendarEvent, CalendarWeek } from '@/types/calendar'
import CalendarDayCell from './CalendarDayCell.vue'

/** The month on the desktop: events inside the days, draggable from one day to another. */
defineProps<{
  weeks: CalendarWeek[]
  timeZone: string
}>()

const emit = defineEmits<{
  clickDay: [day: CalendarDay]
  clickMore: [day: CalendarDay]
  clickEvent: [event: CalendarEvent]
  dropEvent: [eventId: string, fromDay: string, day: CalendarDay]
}>()

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
</script>

<template>
  <div class="flex-1 min-h-0 flex flex-col bg-card rounded-lg overflow-hidden">
    <div class="grid grid-cols-7 border-b border-border shrink-0">
      <div
        v-for="day in WEEKDAYS"
        :key="day"
        class="py-2 text-center text-[11px] font-semibold uppercase tracking-widest select-none text-muted-foreground"
      >
        {{ day }}
      </div>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto grid auto-rows-[minmax(min-content,1fr)]">
      <div v-for="(week, wi) in weeks" :key="wi" class="grid grid-cols-7">
        <CalendarDayCell
          v-for="day in week"
          :key="day.key"
          :day="day"
          :time-zone="timeZone"
          class="last:border-r-0"
          :class="wi === weeks.length - 1 && 'border-b-0'"
          @click-day="emit('clickDay', $event)"
          @click-more="emit('clickMore', $event)"
          @click-event="emit('clickEvent', $event)"
          @drop-event="(id, from, to) => emit('dropEvent', id, from, to)"
        />
      </div>
    </div>
  </div>
</template>
