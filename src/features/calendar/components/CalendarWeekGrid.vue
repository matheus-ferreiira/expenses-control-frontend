<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import { Repeat2 } from 'lucide-vue-next'
import type { CalendarEvent } from '@/types/calendar'
import { useNow } from '@vueuse/core'
import { eventColor, formatZonedTime, toDateKey, zonedMinutes } from '../utils/calendarHelpers'
import { useWeekPositioning } from '../composables/useEventPositioning'

const HOUR_HEIGHT = 64
const TOTAL_HEIGHT = HOUR_HEIGHT * 24

const HOURS = Array.from({ length: 24 }, (_, i) => i)

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const props = defineProps<{
  weekDays: Date[]
  events: CalendarEvent[]
  /** YYYY-MM-DD */
  today: string
  timeZone: string
}>()

const emit = defineEmits<{
  clickEvent: [event: CalendarEvent]
  clickSlot: [date: Date, hour: number]
}>()

const scrollContainer = ref<HTMLElement | null>(null)
const now = useNow({ interval: 60_000 })

const weekDaysRef = computed(() => props.weekDays)
const eventsRef = computed(() => props.events)

const { positionedByDay } = useWeekPositioning(weekDaysRef, eventsRef, computed(() => props.timeZone))

function isTodayCol(day: Date): boolean {
  return toDateKey(day) === props.today
}

const nowPct = computed(() => (zonedMinutes(now.value, props.timeZone) / 1440) * 100)

onMounted(async () => {
  await nextTick()
  if (scrollContainer.value) {
    const scrollToMins = Math.max(0, zonedMinutes(now.value, props.timeZone) - 60)
    scrollContainer.value.scrollTop = (scrollToMins / 1440) * TOTAL_HEIGHT
  }
})
</script>

<template>
  <div class="flex flex-col flex-1 min-h-0 bg-card rounded-lg overflow-hidden">
    <!-- Day headers row -->
    <div class="grid shrink-0 border-b border-border grid-cols-[56px_repeat(7,minmax(0,1fr))]">
      <div class="border-r border-border" />
      <div
        v-for="(day, i) in weekDays"
        :key="i"
        class="flex flex-col items-center justify-center py-2 border-r border-border last:border-r-0 gap-0.5"
      >
        <span
          class="text-[10px] font-semibold uppercase tracking-[0.08em]"
          :class="isTodayCol(day) ? 'text-primary' : 'text-muted-foreground'"
        >
          {{ WEEKDAY_SHORT[day.getDay()] }}
        </span>
        <span
          class="inline-flex items-center justify-center w-7 h-7 rounded-full text-[15px] font-semibold"
          :class="isTodayCol(day) ? 'bg-primary text-primary-foreground' : 'text-foreground'"
        >
          {{ day.getDate() }}
        </span>
      </div>
    </div>

    <!-- All-day events row -->
    <div
      v-if="positionedByDay.some(d => d.allDay.length > 0)"
      class="grid shrink-0 border-b border-border min-h-8 grid-cols-[56px_repeat(7,minmax(0,1fr))]"
    >
      <div class="flex items-center justify-end pr-2 border-r border-border text-[10px] font-medium text-muted-foreground">
        dia todo
      </div>
      <div
        v-for="(dayData, i) in positionedByDay"
        :key="i"
        class="flex flex-col gap-[2px] px-1 py-1 border-r border-border last:border-r-0 min-w-0"
      >
        <button
          v-for="event in dayData.allDay"
          :key="event.id"
          type="button"
          class="text-left text-[10.5px] font-medium px-1.5 py-[1px] rounded bg-muted text-foreground border-l-2 truncate hover:bg-muted/50"
          :style="{ borderLeftColor: eventColor(event.color) }"
          @click="emit('clickEvent', event)"
        >
          {{ event.title }}
        </button>
      </div>
    </div>

    <!-- Scrollable time grid -->
    <div ref="scrollContainer" class="flex-1 overflow-y-auto overflow-x-hidden">
      <div
        class="grid relative grid-cols-[56px_repeat(7,minmax(0,1fr))]"
        :style="{ height: `${TOTAL_HEIGHT}px` }"
      >
        <!-- Hour labels column -->
        <div class="relative">
          <div
            v-for="hour in HOURS"
            :key="hour"
            class="absolute right-2 text-[10px] tabular-nums font-medium select-none text-muted-foreground"
            :style="{ top: `${hour * HOUR_HEIGHT - 6}px` }"
          >
            {{ String(hour).padStart(2, '0') }}:00
          </div>
        </div>

        <!-- Day columns -->
        <div
          v-for="(dayData, dayIdx) in positionedByDay"
          :key="dayIdx"
          class="relative border-r border-border last:border-r-0"
        >
          <!-- Hour grid lines -->
          <div
            v-for="hour in HOURS"
            :key="hour"
            class="absolute w-full border-t border-border cursor-pointer hover:bg-muted/50"
            :style="{ top: `${hour * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }"
            @click="emit('clickSlot', dayData.day, hour)"
          />

          <!-- Current time indicator -->
          <div
            v-if="isTodayCol(dayData.day)"
            class="absolute w-full z-20 flex items-center pointer-events-none"
            :style="{ top: `${nowPct}%` }"
          >
            <div class="w-2 h-2 rounded-full shrink-0 -ml-1 bg-destructive" />
            <div class="flex-1 h-[1.5px] bg-destructive" />
          </div>

          <!-- Positioned events -->
          <button
            v-for="pos in dayData.positioned"
            :key="pos.event.id"
            type="button"
            class="absolute z-10 flex flex-col justify-start rounded overflow-hidden text-left px-1.5 py-0.5 bg-muted border-l-2 hover:brightness-125"
            :style="{
              top: `${pos.topPct}%`,
              height: `${pos.heightPct}%`,
              left: `${pos.leftPct}%`,
              width: `calc(${pos.widthPct}% - 2px)`,
              borderLeftColor: eventColor(pos.event.color),
            }"
            @click.stop="emit('clickEvent', pos.event)"
          >
            <p class="text-[10.5px] font-semibold leading-snug truncate text-foreground">
              {{ pos.event.title }}
            </p>
            <p class="flex items-center gap-1 text-[9.5px] leading-snug truncate text-muted-foreground tabular-nums">
              {{ formatZonedTime(pos.event.start_date, timeZone) }}
              <Repeat2 v-if="pos.event.is_recurring" :size="9" aria-label="Repete" />
            </p>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
