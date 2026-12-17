/** As stored: `custom` = specific weekdays, `weekly` = N times per week, `monthly` = N times per month. */
export type HabitFrequency = 'daily' | 'weekly' | 'monthly' | 'custom'

/**
 * How the backend reads the habit (it also covers old `weekly` habits saved with weekdays).
 * Use this, not `frequency`, to describe or draw the schedule.
 */
export type HabitSchedule = 'daily' | 'weekdays' | 'weekly' | 'monthly'

/** A streak counts days, weeks or months met, depending on the schedule. */
export type HabitStreakUnit = 'day' | 'week' | 'month'

export const HABIT_FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: 'Todo dia',
  custom: 'Dias fixos',
  weekly: 'Por semana',
  monthly: 'Por mês',
}

export interface HabitLog {
  id: string
  habit_id?: string
  completed_date: string
  notes: string | null
  created_at: string
}

export interface Habit {
  id: string
  user_id: string
  name: string
  category: string | null
  description: string | null
  frequency: HabitFrequency
  target_frequency: number
  target_days: number[]
  schedule: HabitSchedule
  color: string | null
  icon: string | null
  is_active: boolean
  is_archived: boolean
  current_streak: number
  longest_streak: number
  streak_unit: HabitStreakUnit
  completion_rate_7d: number
  completion_rate_30d: number
  /** Logged today, in the user's timezone. */
  done_today: boolean
  /** Due today by its schedule (or already done today). */
  due_today: boolean
  /** Progress in the current period (day, week or month). */
  period_done: number
  period_target: number
  /** Last 90 days, newest first. */
  logs: HabitLog[]
  start_date: string | null
  created_at: string
  updated_at: string
}

export interface HabitStats {
  current_streak: number
  longest_streak: number
  streak_unit: HabitStreakUnit
  schedule: HabitSchedule
  completion_rate_30d: number
  completion_rate_7d: number
  completed_today: boolean
  due_today: boolean
  period_done: number
  period_target: number
  completed_this_week: number
  completed_this_month: number
  total_completed: number
}

export interface HabitHeatmapEntry {
  date: string
  count: number
}

export interface CreateHabitPayload {
  name: string
  category?: string | null
  description?: string
  frequency_type: HabitFrequency
  target_frequency?: number
  target_days?: number[]
  color?: string
  icon?: string
}

export type UpdateHabitPayload = Partial<CreateHabitPayload>

export interface LogHabitPayload {
  date?: string
  notes?: string
}
