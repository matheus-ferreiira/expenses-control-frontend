import type { HabitStreakUnit } from './habits'
import type { TaskPriority, TaskStatus } from './tasks'

/** GET /api/v1/dashboard — the "Hoje" screen, computed by the backend in the user's timezone. */
export interface DashboardData {
  date: DashboardDate
  tasks: DashboardTasks
  agenda: DashboardAgenda
  bills: DashboardBills
  finance: DashboardFinance
  bank_review: DashboardBankReview
  /** null while the Hábitos module is off for the user */
  habits: DashboardHabits | null
}

export interface DashboardDate {
  /** Y-m-d in the user's timezone */
  today: string
  tomorrow: string
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  weekday: number
  /** "quinta-feira" */
  weekday_name: string
  /** "16:23", user's local time when the payload was built */
  now: string
  timezone: string
}

export interface DashboardTask {
  id: string
  title: string
  priority: TaskPriority | null
  status: TaskStatus | null
  is_done: boolean
  /** Y-m-d */
  due_date: string
  /** "09:00" or null */
  due_time: string | null
  is_recurring: boolean
}

export interface DashboardTasks {
  /** Up to 20, most recent first; `counts.overdue` covers all of them */
  overdue: DashboardTask[]
  today_with_time: DashboardTask[]
  /** Open first (most urgent on top), done ones at the end */
  today_without_time: DashboardTask[]
  counts: {
    overdue: number
    today: number
    today_done: number
    today_open: number
  }
}

export interface DashboardAgendaItem {
  type: 'event' | 'task'
  /** Task id, event id, or "{series id}:{date}" for a repetition of a recurring event */
  id: string
  /** Calendar row to open (null for tasks) */
  event_id: string | null
  title: string
  /** Local "HH:MM"; null for all-day events and events that started before today */
  time: string | null
  end_time: string | null
  all_day: boolean
  started_before: boolean
  is_done: boolean
  color: string | null
  location: string | null
  priority: TaskPriority | null
  /** ISO 8601 with the user's offset */
  starts_at: string
  ends_at: string
}

export interface DashboardAgenda {
  items: DashboardAgendaItem[]
  /** What is happening now (in_progress) or comes next today */
  next: (DashboardAgendaItem & { in_progress: boolean }) | null
  events_count: number
}

export interface DashboardBill {
  kind: 'forecast' | 'card_statement'
  /** Transaction id, or "{card id}:{cycle}" for a statement */
  id: string
  title: string
  /** Y-m-d */
  due_on: string
  /** Negative when overdue */
  days_until: number
  overdue: boolean
  amount_cents: number
  account_name: string | null
  card_id: string | null
  /** "2026-11" for statements */
  cycle: string | null
}

export interface DashboardBills {
  /** Last day covered (today + 7) */
  until: string
  items: DashboardBill[]
  count: number
  total_cents: number
  overdue_count: number
}

export interface DashboardFinance {
  /** "Nas contas": active accounts, reserves left out */
  available_cents: number
  /** "Guardado": reserve accounts */
  reserve_cents: number
  month: {
    year: number
    month: number
    income_cents: number
    expenses_cents: number
    /** "Sobra até hoje": income − expenses */
    leftover_cents: number
    reserved_cents: number
  }
}

export interface DashboardBankReview {
  /** Bank transactions waiting in "A lançar" */
  to_review_count: number
  connections_count: number
  /** When a bank last refreshed its data (ISO), null without connections */
  last_updated_at: string | null
}

export interface DashboardHabit {
  id: string
  name: string
  color: string | null
  icon: string | null
  done_today: boolean
  current_streak: number
  /** What the streak counts, by the habit's schedule */
  streak_unit: HabitStreakUnit
}

export interface DashboardHabits {
  items: DashboardHabit[]
  total: number
  done: number
}
