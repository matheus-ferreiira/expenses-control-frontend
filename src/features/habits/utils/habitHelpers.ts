import { addDaysToKey, weekdayOfKey } from '@/features/calendar/utils/calendarHelpers'
import type {
  Habit,
  HabitFields,
  HabitFrequency,
  HabitSchedule,
  HabitStreakUnit,
  UpdateHabitPayload,
} from '@/types/habits'
import { formatDate } from '@/utils/date'

/** 0 = domingo … 6 = sábado, como no backend */
export const WEEKDAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const
export const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const

// ── Frequência ───────────────────────────────────────────────────────────────

/** A regra inteira: muda e é salva junta */
export type HabitRule = Pick<HabitFields, 'schedule' | 'target_days' | 'target_frequency'>

export const SCHEDULE_LABELS: Record<HabitSchedule, string> = {
  daily: 'Todo dia',
  weekdays: 'Dias fixos',
  weekly: 'Vezes por semana',
  monthly: 'Vezes por mês',
}

const FREQUENCY_OF: Record<HabitSchedule, HabitFrequency> = {
  daily: 'daily',
  weekdays: 'custom',
  weekly: 'weekly',
  monthly: 'monthly',
}

/** "Todo dia", "Seg, Qua, Sex", "3x por semana", "1x por mês" */
export function ruleLabel(rule: HabitRule): string {
  switch (rule.schedule) {
    case 'weekdays': {
      const days = [...rule.target_days].sort((a, b) => a - b)
      if (days.length === 0) return 'Escolha os dias'
      if (days.length === 7) return 'Todo dia'
      if (days.join() === '1,2,3,4,5') return 'Seg a Sex'
      return days.map((day) => WEEKDAY_NAMES[day as 0]).join(', ')
    }
    case 'weekly':
      return `${rule.target_frequency}x por semana`
    case 'monthly':
      return `${rule.target_frequency}x por mês`
    default:
      return 'Todo dia'
  }
}

export function isRuleComplete(rule: HabitRule): boolean {
  return rule.schedule !== 'weekdays' || rule.target_days.length > 0
}

/** Mudança da tela no formato da API: só vai o que mudou, e a frequência vai sempre inteira */
export function toHabitPayload(
  patch: Partial<HabitFields & Pick<Habit, 'name' | 'description'>>,
): UpdateHabitPayload {
  const { schedule, target_days, target_frequency, start_date, ...rest } = patch
  const payload: UpdateHabitPayload = { ...rest }
  if (start_date) payload.start_date = start_date
  if (schedule) {
    const counts = schedule === 'weekly' || schedule === 'monthly'
    payload.frequency_type = FREQUENCY_OF[schedule]
    payload.target_frequency = counts ? (target_frequency ?? 1) : 1
    payload.target_days = schedule === 'weekdays' ? [...(target_days ?? [])].sort((a, b) => a - b) : []
  }
  return payload
}

/** "1 de 3 nesta semana" para quem conta vezes; null nos outros */
export function periodLabel(habit: Habit): string | null {
  if (habit.schedule !== 'weekly' && habit.schedule !== 'monthly') return null
  if (habit.period_target === 0) return null
  return `${habit.period_done} de ${habit.period_target} ${habit.schedule === 'weekly' ? 'nesta semana' : 'neste mês'}`
}

// ── Sequência ────────────────────────────────────────────────────────────────

const STREAK_UNITS: Record<HabitStreakUnit, [string, string]> = {
  day: ['dia', 'dias'],
  week: ['semana', 'semanas'],
  month: ['mês', 'meses'],
}
const DAYS_IN_UNIT: Record<HabitStreakUnit, number> = { day: 1, week: 7, month: 30 }

export function streakUnit(n: number, unit: HabitStreakUnit): string {
  return STREAK_UNITS[unit][n === 1 ? 0 : 1]
}

/** "3 dias", "2 semanas", "1 mês" */
export function streakLabel(n: number, unit: HabitStreakUnit): string {
  return `${n} ${streakUnit(n, unit)}`
}

/** A sequência em andamento que já dura mais tempo: 3 semanas valem mais que 10 dias */
export function bestStreak(habits: Habit[]): { count: number; unit: HabitStreakUnit } | null {
  const length = (h: Habit) => h.current_streak * DAYS_IN_UNIT[h.streak_unit]
  const best = habits.reduce<Habit | null>((top, h) => (!top || length(h) > length(top) ? h : top), null)
  return best && best.current_streak > 0 ? { count: best.current_streak, unit: best.streak_unit } : null
}

// ── Dias ─────────────────────────────────────────────────────────────────────

export function hasLogOn(habit: Habit, date: string): boolean {
  return habit.logs.some((l) => l.completed_date === date)
}

/** O hábito pede este dia? (quem conta vezes aceita qualquer um) */
export function isScheduledOn(habit: HabitRule, date: string): boolean {
  return habit.schedule !== 'weekdays' || habit.target_days.includes(weekdayOfKey(date))
}

/** Mesma regra da API: nem futuro, nem antes do começo */
export function canMark(habit: Pick<Habit, 'start_date'>, date: string, today: string): boolean {
  return date <= today && (!habit.start_date || date >= habit.start_date)
}

/** Os últimos 7 dias, do mais antigo até hoje */
export function lastSevenDays(today: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i - 6))
}

/** "terça-feira, 15 de dezembro" */
export function longDay(date: string): string {
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "15 de dez. de 2026" */
export function shortDate(date: string): string {
  return formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' })
}
