import type { Habit, HabitHeatmapEntry, HabitStreakUnit } from '@/types/habits'
import { toISODate, formatDate } from '@/utils/date'
import { WEEKDAY_LABELS, type DotDay, type HeatmapCell } from '../types'

export function hasLogOn(habit: Habit, date: string): boolean {
  return habit.logs.some((l) => l.completed_date === date)
}

export function isCompletedToday(habit: Habit): boolean {
  return hasLogOn(habit, toISODate(new Date()))
}

const STREAK_UNITS: Record<HabitStreakUnit, [string, string]> = {
  day: ['dia', 'dias'],
  week: ['semana', 'semanas'],
  month: ['mês', 'meses'],
}

/** "3 dias", "2 semanas", "1 mês"; "—" when there is no streak. */
export function streakLabel(n: number, unit: HabitStreakUnit = 'day'): string {
  if (n === 0) return '—'
  const [one, many] = STREAK_UNITS[unit]
  return `${n} ${n === 1 ? one : many}`
}

/** Unit word for a number already on screen: "dias", "semana"… */
export function streakUnitWord(n: number, unit: HabitStreakUnit = 'day'): string {
  const [one, many] = STREAK_UNITS[unit]
  return n === 1 ? one : many
}

/** "Todo dia", "Seg, Qua, Sex", "3x por semana", "1x por mês". */
export function scheduleLabel(habit: Habit): string {
  switch (habit.schedule) {
    case 'weekdays': {
      const days = [...habit.target_days].sort((a, b) => a - b)
      if (days.length === 7) return 'Todo dia'
      if (days.join() === '1,2,3,4,5') return 'Seg a Sex'
      return days.map((d) => WEEKDAY_LABELS[d as 0 | 1 | 2 | 3 | 4 | 5 | 6]).join(', ')
    }
    case 'weekly':
      return `${habit.target_frequency}x por semana`
    case 'monthly':
      return `${habit.target_frequency}x por mês`
    default:
      return 'Todo dia'
  }
}

/** "1 de 3 nesta semana" for N-times habits; null for daily and weekday habits. */
export function periodProgressLabel(habit: Habit): string | null {
  if (habit.schedule !== 'weekly' && habit.schedule !== 'monthly') return null
  if (habit.period_target === 0) return null
  const where = habit.schedule === 'weekly' ? 'nesta semana' : 'neste mês'
  return `${Math.min(habit.period_done, habit.period_target)} de ${habit.period_target} ${where}`
}

/** Whether the schedule asks for this day (N-times habits: any day counts). */
export function isScheduledOn(habit: Habit, date: Date): boolean {
  if (habit.schedule !== 'weekdays') return true
  return habit.target_days.includes(date.getDay())
}

/** Same rule as the API: not in the future, not before start_date. */
export function canLogDate(habit: Habit, date: string, today = toISODate(new Date())): boolean {
  if (date > today) return false
  return !habit.start_date || date >= habit.start_date
}

/** The last 7 days (oldest first), ending today. */
export function getWeeklyDots(habit: Habit): DotDay[] {
  const today = new Date()
  const todayStr = toISODate(today)

  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today)
    date.setDate(today.getDate() - 6 + i)
    const dateStr = toISODate(date)
    const dayOfWeek = date.getDay()

    return {
      date: dateStr,
      dayOfWeek,
      dayLabel: WEEKDAY_LABELS[dayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6],
      dayNumber: date.getDate(),
      isTarget: isScheduledOn(habit, date),
      isLogged: hasLogOn(habit, dateStr),
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
      canToggle: canLogDate(habit, dateStr, todayStr),
    } satisfies DotDay
  })
}

/**
 * `weeks` columns (Sunday → Saturday rows) ending with the current week.
 * Days after today are empty cells.
 */
export function buildHeatmapGrid(
  entries: HabitHeatmapEntry[],
  weeks = 12,
): HeatmapCell[][] {
  const entryMap = new Map<string, number>(entries.map((e) => [e.date, e.count]))

  const today = new Date()
  const todayStr = toISODate(today)
  const startDate = new Date(today)
  startDate.setDate(today.getDate() - today.getDay() - (weeks - 1) * 7)

  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const d = new Date(startDate)
      d.setDate(startDate.getDate() + week * 7 + day)
      const dateStr = toISODate(d)
      if (dateStr > todayStr) return { date: '', count: 0, isEmpty: true }
      return { date: dateStr, count: entryMap.get(dateStr) ?? 0, isEmpty: false }
    }),
  )
}

export function heatmapColorClass(count: number): string {
  if (count === 0) return 'bg-muted'
  if (count === 1) return 'bg-primary/30'
  if (count === 2) return 'bg-primary/55'
  return 'bg-primary/85'
}

export function formatLogDate(date: string): string {
  return formatDate(date, { day: '2-digit', month: 'short', year: undefined })
}

export function getCompletionRateLabel(rate: number): string {
  if (rate == null || isNaN(rate)) return '0%'
  return `${Math.round(rate)}%`
}
