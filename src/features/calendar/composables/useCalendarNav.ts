import { ref, computed } from 'vue'
import type { Ref } from 'vue'
import { useNow } from '@vueuse/core'
import type { ViewMode } from '@/types/calendar'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  addDays,
  addDaysToKey,
  dateFromKey,
  formatWeekRange,
  toDateKey,
  zonedDateKey,
} from '../utils/calendarHelpers'

/** Days ahead in the list while it shows the current period */
const LIST_DAYS_AHEAD = 30

/** Period and view of the Agenda. "Today" is the user's (profile timezone) and moves at midnight. */
export function useCalendarNav(timeZone: Ref<string>) {
  const now = useNow({ interval: 60_000 })
  const today = computed(() => zonedDateKey(now.value, timeZone.value))

  const currentDate = ref(dateFromKey(today.value))
  const viewMode = ref<ViewMode>('week')

  const currentYear = computed(() => currentDate.value.getFullYear())
  const currentMonth = computed(() => currentDate.value.getMonth())
  /** YYYY-MM */
  const monthKey = computed(() => toDateKey(currentDate.value).slice(0, 7))

  const weekDays = computed<Date[]>(() => {
    const start = startOfWeek(currentDate.value)
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  })

  const weekRange = computed(() => ({
    start: toDateKey(startOfWeek(currentDate.value)),
    end: toDateKey(endOfWeek(currentDate.value)),
  }))

  const isCurrentPeriod = computed(() =>
    viewMode.value === 'week'
      ? weekRange.value.start <= today.value && today.value <= weekRange.value.end
      : monthKey.value === today.value.slice(0, 7),
  )

  /** The list starts today and looks 30 days ahead; in any other month it shows that whole month. */
  const listRange = computed(() =>
    isCurrentPeriod.value
      ? { start: today.value, end: addDaysToKey(today.value, LIST_DAYS_AHEAD) }
      : {
          start: toDateKey(startOfMonth(currentYear.value, currentMonth.value)),
          end: toDateKey(endOfMonth(currentYear.value, currentMonth.value)),
        },
  )

  /** Header text when the period is not simply the month (undefined = month name) */
  const periodLabel = computed(() => {
    if (viewMode.value === 'week') {
      return formatWeekRange(startOfWeek(currentDate.value), endOfWeek(currentDate.value))
    }
    if (viewMode.value === 'agenda' && isCurrentPeriod.value) return `Próximos ${LIST_DAYS_AHEAD} dias`
    return undefined
  })

  function move(step: 1 | -1) {
    currentDate.value =
      viewMode.value === 'week' ? addDays(currentDate.value, 7 * step) : addMonths(currentDate.value, step)
  }

  function goToday() {
    currentDate.value = dateFromKey(today.value)
  }

  function goTo(dateKey: string) {
    currentDate.value = dateFromKey(dateKey)
  }

  /** YYYY-MM from the month picker */
  function goToMonth(month: string) {
    if (month === today.value.slice(0, 7)) goToday()
    else goTo(`${month}-01`)
  }

  function setView(mode: ViewMode) {
    viewMode.value = mode
  }

  return {
    today,
    viewMode,
    currentYear,
    currentMonth,
    monthKey,
    weekDays,
    weekRange,
    listRange,
    isCurrentPeriod,
    periodLabel,
    prev: () => move(-1),
    next: () => move(1),
    goToday,
    goTo,
    goToMonth,
    setView,
  }
}
