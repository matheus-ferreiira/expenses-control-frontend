import { client, unwrap } from './client'
import { API_ENDPOINTS } from '@/constants/api'
import type { ApiResponse } from '@/types/api'
import type {
  CalendarEvent,
  CalendarEventRecord,
  CalendarScopeTarget,
  CreateCalendarEventPayload,
  UpdateCalendarEventPayload,
  CalendarFilters,
} from '@/types/calendar'

export const calendarApi = {
  /** Occurrences in the window (repeating events once per repetition). */
  list: (filters?: CalendarFilters) =>
    client
      .get<ApiResponse<CalendarEvent[]>>(API_ENDPOINTS.CALENDAR.BASE, { params: filters })
      .then(unwrap),

  get: (id: string) =>
    client.get<ApiResponse<CalendarEventRecord>>(API_ENDPOINTS.CALENDAR.DETAIL(id)).then(unwrap),

  create: (payload: CreateCalendarEventPayload) =>
    client.post<ApiResponse<CalendarEventRecord>>(API_ENDPOINTS.CALENDAR.BASE, payload).then(unwrap),

  /** With `scope: 'occurrence'` the repetition becomes its own event (returned). */
  update: (id: string, payload: UpdateCalendarEventPayload, target?: CalendarScopeTarget) =>
    client
      .put<ApiResponse<CalendarEventRecord>>(API_ENDPOINTS.CALENDAR.DETAIL(id), { ...payload, ...target })
      .then(unwrap),

  /** With `scope: 'occurrence'` only that repetition is removed. */
  delete: (id: string, target?: CalendarScopeTarget) =>
    client
      .delete<ApiResponse<null>>(API_ENDPOINTS.CALENDAR.DETAIL(id), { params: target })
      .then(unwrap),

  upcoming: (days?: number) =>
    client
      .get<ApiResponse<CalendarEvent[]>>(API_ENDPOINTS.CALENDAR.UPCOMING, { params: { days } })
      .then(unwrap),
}
