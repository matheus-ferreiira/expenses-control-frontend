<script setup lang="ts">
import { computed } from 'vue'
import { Repeat2 } from 'lucide-vue-next'
import { formatDate } from '@/utils/date'
import type { CalendarEvent } from '@/types/calendar'
import { eventColor, formatZonedTime } from '../utils/calendarHelpers'

/** One event in a list (Lista, and the chosen day of the month on the phone). Tapping opens it. */
const props = defineProps<{
  event: CalendarEvent
  timeZone: string
  /** YYYY-MM-DD of the day it is listed under */
  day: string
}>()
const emit = defineEmits<{ open: [event: CalendarEvent] }>()

const startedBefore = computed(() => props.event.start_day < props.day)

const time = computed(() => {
  if (props.event.is_all_day) return 'Dia todo'
  if (startedBefore.value) return '—'
  return formatZonedTime(props.event.start_date, props.timeZone)
})

const detail = computed(() => {
  const { event, day } = props
  const parts: string[] = []
  const endTime = event.is_all_day ? '' : formatZonedTime(event.end_date, props.timeZone)
  if (event.end_day > day) {
    const last = formatDate(event.end_day, { weekday: 'short', day: 'numeric', month: 'short' })
    parts.push(endTime ? `Até ${last}, ${endTime}` : `Até ${last}`)
  } else if (endTime) {
    parts.push(startedBefore.value ? `Começou antes, até ${endTime}` : `Até ${endTime}`)
  }
  if (event.location) parts.push(event.location)
  return parts.join(' · ')
})
</script>

<template>
  <button
    type="button"
    class="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
    @click="emit('open', event)"
  >
    <span class="w-14 shrink-0 text-[12px] tabular-nums whitespace-nowrap text-muted-foreground">{{ time }}</span>
    <span class="size-2 rounded-full shrink-0" :style="{ backgroundColor: eventColor(event.color) }" aria-hidden="true" />
    <span class="min-w-0 flex-1">
      <span class="block text-[14px] font-medium text-foreground truncate">{{ event.title }}</span>
      <span v-if="detail" class="block text-[12px] text-muted-foreground truncate">{{ detail }}</span>
    </span>
    <Repeat2 v-if="event.is_recurring" :size="14" class="shrink-0 text-muted-foreground" aria-label="Repete" />
  </button>
</template>
