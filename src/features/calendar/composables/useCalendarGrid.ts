import { computed } from 'vue'
import type { Ref } from 'vue'
import type { CalendarDay, CalendarEvent, CalendarWeek } from '@/types/calendar'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  isSameMonth,
  isWeekend,
  toDateKey,
  zonedDateKey,
  eventCoversDay,
} from '../utils/calendarHelpers'

export function useCalendarGrid(
  year: Ref<number>,
  month: Ref<number>,
  events: Ref<CalendarEvent[]>,
  timeZone: Ref<string>,
) {
  const weeks = computed<CalendarWeek[]>(() => {
    return buildMonthGrid(year.value, month.value, events.value, zonedDateKey(new Date(), timeZone.value))
  })

  /** First and last day shown by the grid (YYYY-MM-DD), including the neighbouring months. */
  const range = computed(() => {
    const first = weeks.value[0]?.[0]?.date ?? startOfMonth(year.value, month.value)
    const last = weeks.value[weeks.value.length - 1]?.[6]?.date ?? endOfMonth(year.value, month.value)
    return { start: toDateKey(first), end: toDateKey(last) }
  })

  return { weeks, range }
}

// Each cell is a calendar date (its Date only carries year/month/day); events land on it by the
// user-local days the backend computed, never by UTC.
function buildMonthGrid(year: number, month: number, events: CalendarEvent[], todayKey: string): CalendarWeek[] {
  const monthStart = startOfMonth(year, month)
  const monthEnd = endOfMonth(year, month)

  // Grid starts on the Sunday before (or on) the first day of the month
  const cursor = new Date(startOfWeek(monthStart, 0))
  const weeks: CalendarWeek[] = []

  // Always 4 to 6 full weeks
  while (weeks.length < 4 || cursor <= monthEnd) {
    const week: CalendarDay[] = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(cursor)
      const key = toDateKey(date)
      week.push({
        date,
        isCurrentMonth: isSameMonth(date, monthStart),
        isToday: key === todayKey,
        isWeekend: isWeekend(date),
        events: events.filter((ev) => eventCoversDay(ev, key)),
      })
      cursor.setDate(cursor.getDate() + 1)
    }
    weeks.push(week as CalendarWeek)
  }

  return weeks
}
