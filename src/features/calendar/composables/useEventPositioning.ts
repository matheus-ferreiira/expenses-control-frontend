import { computed } from 'vue'
import type { Ref } from 'vue'
import type { CalendarEvent } from '@/types/calendar'
import { eventCoversDay, toDateKey, zonedDateKey, zonedMinutes } from '../utils/calendarHelpers'

export interface PositionedEvent {
  event: CalendarEvent
  topPct: number
  heightPct: number
  leftPct: number
  widthPct: number
}

const MINS_IN_DAY = 1440

/** Start/end minutes of the occurrence inside one local day (clamped to the day). */
function minutesInDay(event: CalendarEvent, dayKey: string, timeZone: string) {
  const start = event.start_day < dayKey ? 0 : zonedMinutes(event.start_date, timeZone)
  const end = zonedDateKey(event.end_date, timeZone) > dayKey ? MINS_IN_DAY : zonedMinutes(event.end_date, timeZone)
  return { start, duration: Math.max(15, end - start) }
}

function assignColumns(events: PositionedEvent[]): void {
  if (events.length === 0) return

  const columns: PositionedEvent[][] = []

  for (const ev of events) {
    let placed = false
    for (const col of columns) {
      const last = col[col.length - 1]
      if (!last) continue
      const lastEndPct = last.topPct + last.heightPct
      if (lastEndPct <= ev.topPct) {
        col.push(ev)
        placed = true
        break
      }
    }
    if (!placed) columns.push([ev])
  }

  const totalCols = columns.length
  columns.forEach((col, colIdx) => {
    col.forEach((ev) => {
      ev.widthPct = 100 / totalCols
      ev.leftPct = colIdx * (100 / totalCols)
    })
  })
}

export function positionEventsForDay(
  events: CalendarEvent[],
  dayDate: Date,
  timeZone: string,
): PositionedEvent[] {
  const dayKey = toDateKey(dayDate)
  const positioned: PositionedEvent[] = events
    .filter((e) => !e.is_all_day && eventCoversDay(e, dayKey))
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .map((event) => {
      const { start, duration } = minutesInDay(event, dayKey, timeZone)
      return {
        event,
        topPct: (start / MINS_IN_DAY) * 100,
        heightPct: (duration / MINS_IN_DAY) * 100,
        leftPct: 0,
        widthPct: 100,
      }
    })

  assignColumns(positioned)
  return positioned
}

export function useWeekPositioning(
  weekDays: Ref<Date[]>,
  events: Ref<CalendarEvent[]>,
  timeZone: Ref<string>,
) {
  const positionedByDay = computed(() =>
    weekDays.value.map((day) => ({
      day,
      positioned: positionEventsForDay(events.value, day, timeZone.value),
      allDay: events.value.filter((e) => e.is_all_day && eventCoversDay(e, toDateKey(day))),
    })),
  )

  return { positionedByDay }
}
