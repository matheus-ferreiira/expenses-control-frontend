<script setup lang="ts">
import { ref } from 'vue'
import type { CalendarDay, CalendarEvent } from '@/types/calendar'
import CalendarEventChip from './CalendarEventChip.vue'

const MAX_VISIBLE = 3

const props = defineProps<{
  day: CalendarDay
  timeZone: string
}>()

const emit = defineEmits<{
  clickDay: [day: CalendarDay]
  clickMore: [day: CalendarDay]
  clickEvent: [event: CalendarEvent]
  dropEvent: [eventId: string, fromDay: string, day: CalendarDay]
}>()

const isDragOver = ref(false)

function onDragOver(e: DragEvent) {
  e.preventDefault()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
  isDragOver.value = true
}

function onDragLeave(e: DragEvent) {
  // Only clear when leaving the cell entirely (not entering a child)
  if (!(e.currentTarget as HTMLElement)?.contains(e.relatedTarget as Node)) isDragOver.value = false
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = false
  try {
    const { id, day } = JSON.parse(e.dataTransfer?.getData('text/plain') ?? '') as { id?: string; day?: string }
    if (id && day) emit('dropEvent', id, day, props.day)
  } catch {
    // something else was dropped here (a link, text from another app)
  }
}
</script>

<template>
  <div
    class="min-h-[92px] min-w-0 p-1.5 border-r border-b border-border cursor-pointer select-none transition-colors hover:bg-muted/50"
    :class="isDragOver && 'bg-primary/15'"
    @click="emit('clickDay', day)"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div class="flex justify-end mb-1">
      <span
        class="inline-flex items-center justify-center size-6 rounded-full text-[12px] font-medium tabular-nums"
        :class="day.isToday
          ? 'bg-primary text-primary-foreground'
          : day.isCurrentMonth
            ? 'text-foreground'
            : 'text-muted-foreground'"
      >
        {{ day.date.getDate() }}
      </span>
    </div>

    <div class="space-y-[2px]">
      <CalendarEventChip
        v-for="event in day.events.slice(0, MAX_VISIBLE)"
        :key="event.id"
        :event="event"
        :day="day.key"
        :time-zone="timeZone"
        @open="emit('clickEvent', event)"
      />
      <button
        v-if="day.events.length > MAX_VISIBLE"
        type="button"
        class="px-1 text-[10.5px] font-medium text-primary hover:underline"
        @click.stop="emit('clickMore', day)"
      >
        Mais {{ day.events.length - MAX_VISIBLE }}
      </button>
    </div>
  </div>
</template>
