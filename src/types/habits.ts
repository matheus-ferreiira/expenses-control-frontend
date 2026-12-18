/** As stored: `custom` = specific weekdays, `weekly` = N times per week, `monthly` = N times per month. */
export type HabitFrequency = 'daily' | 'weekly' | 'monthly' | 'custom'

/**
 * How the backend reads the habit (it also covers old `weekly` habits saved with weekdays).
 * Use this, not `frequency`, to describe or draw the schedule.
 */
export type HabitSchedule = 'daily' | 'weekdays' | 'weekly' | 'monthly'

/** A streak counts days, weeks or months met, depending on the schedule. */
export type HabitStreakUnit = 'day' | 'week' | 'month'

export interface HabitLog {
  id: string
  habit_id?: string
  completed_date: string
  notes: string | null
  created_at: string
}

/** What HabitFieldsCard edits; a Habit already has this shape. */
export interface HabitFields {
  schedule: HabitSchedule
  /** 0 = Sunday … 6 = Saturday, for `weekdays` */
  target_days: number[]
  /** Times per week or month */
  target_frequency: number
  start_date: string | null
  color: string | null
  icon: string | null
}

export interface Habit extends HabitFields {
  id: string
  user_id: string
  name: string
  /** Kept by the API, not shown in the interface */
  category: string | null
  description: string | null
  frequency: HabitFrequency
  is_active: boolean
  is_archived: boolean
  current_streak: number
  longest_streak: number
  streak_unit: HabitStreakUnit
  completion_rate_7d: number
  completion_rate_30d: number
  /** Logged today, in the user's timezone. */
  done_today: boolean
  /** Due today by its schedule (or, for N-times habits, already done today). */
  due_today: boolean
  /** Progress in the current period (day, week or month). */
  period_done: number
  period_target: number
  /** Last 90 days, newest first. */
  logs: HabitLog[]
  created_at: string
  updated_at: string
}

export interface HabitHeatmapEntry {
  date: string
  count: number
}

export interface CreateHabitPayload {
  name: string
  description?: string | null
  frequency_type?: HabitFrequency
  target_frequency?: number
  target_days?: number[]
  color?: string | null
  icon?: string | null
  start_date?: string
}

/** Only what is sent changes; null clears the field. */
export type UpdateHabitPayload = Partial<CreateHabitPayload>
