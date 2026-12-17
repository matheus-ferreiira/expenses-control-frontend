export type EventSource = 'manual' | 'google' | 'import'
export type EventColor =
  | 'slate'
  | 'blue'
  | 'violet'
  | 'green'
  | 'yellow'
  | 'red'
  | 'pink'
  | 'orange'

export type ViewMode = 'month' | 'week' | 'agenda'

/** The stored event (POST/PUT/GET /calendar/{id}). */
export interface CalendarEventRecord {
  id: string
  user_id: string
  title: string
  description: string | null
  location: string | null
  start_date: string
  end_date: string
  is_all_day: boolean
  color: EventColor | null
  source: EventSource
  external_id: string | null
  recurrence_rule: string | null
  created_at: string
  updated_at: string
}

/**
 * One occurrence from GET /calendar and /calendar/upcoming. A repeating event appears once per
 * repetition; edits and deletes go to `event_id` (with `scope` + `occurrence_date` for a repetition).
 */
export interface CalendarEvent extends CalendarEventRecord {
  /** Unique per occurrence: the event id, or "{series id}:{occurrence date}" for a repetition */
  id: string
  /** Stored event to edit or delete (the series for a repetition) */
  event_id: string
  series_id: string | null
  is_recurring: boolean
  /** User-local date (YYYY-MM-DD) the occurrence starts on */
  occurrence_date: string
  /** User-local dates (YYYY-MM-DD) the occurrence covers, inclusive. Bucket days by these. */
  start_day: string
  end_day: string
}

/** For a repeating event: change/remove only one repetition, or the whole series. */
export type CalendarEditScope = 'series' | 'occurrence'

export interface CalendarScopeTarget {
  scope: CalendarEditScope
  occurrence_date?: string
}

export interface CreateCalendarEventPayload {
  title: string
  description?: string | null
  location?: string | null
  /** ISO instant, or a plain date (YYYY-MM-DD) for all-day events */
  start_date: string
  end_date: string
  is_all_day?: boolean
  color?: EventColor
  /** RRULE subset: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL, COUNT|UNTIL, BYDAY (weekly) */
  recurrence_rule?: string | null
}

export type UpdateCalendarEventPayload = Partial<CreateCalendarEventPayload>

export interface CalendarFilters {
  /** YYYY-MM-DD (whole day in the user's timezone) or an ISO instant */
  start_date?: string
  end_date?: string
}

export interface CalendarDay {
  date: Date
  /** YYYY-MM-DD */
  key: string
  isCurrentMonth: boolean
  isToday: boolean
  isWeekend: boolean
  events: CalendarEvent[]
}

export type CalendarWeek = [
  CalendarDay,
  CalendarDay,
  CalendarDay,
  CalendarDay,
  CalendarDay,
  CalendarDay,
  CalendarDay,
]
