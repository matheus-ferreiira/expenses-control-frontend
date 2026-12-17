<script setup lang="ts">
import { Repeat2 } from 'lucide-vue-next'
import type { CalendarEvent } from '@/types/calendar'
import { eventColor, formatZonedTime } from '../utils/calendarHelpers'

/** An event inside a day of the month (desktop). Can be dragged to another day. */
const props = defineProps<{
  event: CalendarEvent
  /** YYYY-MM-DD of the cell: a longer event is moved by the day it was grabbed on */
  day: string
  timeZone: string
}>()

const emit = defineEmits<{ open: [] }>()

function onDragStart(e: DragEvent) {
  if (!e.dataTransfer) return
  e.dataTransfer.setData('text/plain', JSON.stringify({ id: props.event.id, day: props.day }))
  e.dataTransfer.effectAllowed = 'move'
}
</script>

<template>
  <div
    draggable="true"
    role="button"
    tabindex="0"
    class="flex items-center gap-1 rounded bg-muted border-l-2 px-1.5 py-[1px] text-[10.5px] font-medium leading-[1.5] text-foreground select-none cursor-grab active:cursor-grabbing hover:brightness-125 outline-none focus-visible:ring-2 focus-visible:ring-primary"
    :style="{ borderLeftColor: eventColor(event.color) }"
    :title="event.title"
    @click.stop="emit('open')"
    @keydown.enter.stop.prevent="emit('open')"
    @dragstart.stop="onDragStart"
  >
    <span v-if="!event.is_all_day && event.start_day === day" class="shrink-0 tabular-nums text-muted-foreground">
      {{ formatZonedTime(event.start_date, timeZone) }}
    </span>
    <span class="truncate">{{ event.title }}</span>
    <Repeat2 v-if="event.is_recurring" :size="9" class="ml-auto shrink-0 text-muted-foreground" aria-label="Repete" />
  </div>
</template>
