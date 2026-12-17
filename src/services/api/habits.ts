import { client, unwrap, unwrapPaginated } from './client'
import { API_ENDPOINTS } from '@/constants/api'
import type { ApiResponse, PaginatedResponse } from '@/types/api'
import type {
  Habit,
  HabitStats,
  HabitHeatmapEntry,
  CreateHabitPayload,
  UpdateHabitPayload,
  LogHabitPayload,
} from '@/types/habits'
import { toISODate } from '@/utils/date'

export const habitsApi = {
  list: (params?: { per_page?: number; archived?: boolean; search?: string }) =>
    client
      .get<PaginatedResponse<Habit>>(API_ENDPOINTS.HABITS.BASE, {
        params: { ...params, archived: params?.archived ? 1 : undefined },
      })
      .then(unwrapPaginated),

  get: (id: string) =>
    client.get<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.DETAIL(id)).then(unwrap),

  create: (payload: CreateHabitPayload) =>
    client.post<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.BASE, payload).then(unwrap),

  update: (id: string, payload: UpdateHabitPayload) =>
    client.put<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.DETAIL(id), payload).then(unwrap),

  delete: (id: string) =>
    client.delete<ApiResponse<null>>(API_ENDPOINTS.HABITS.DETAIL(id)).then(unwrap),

  archive: (id: string) =>
    client.patch<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.ARCHIVE(id)).then(unwrap),

  unarchive: (id: string) =>
    client.patch<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.UNARCHIVE(id)).then(unwrap),

  /** Marks a day (today by default). Past days are fine; future days and days before start_date are refused. */
  log: (id: string, payload?: LogHabitPayload) =>
    client
      .post<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.LOG(id), {
        completed_date: payload?.date ?? toISODate(new Date()),
        notes: payload?.notes,
      })
      .then(unwrap),

  /** Unmarks a day (today by default) and returns the updated habit. */
  unlog: (id: string, date?: string) =>
    client
      .delete<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.UNLOG(id), {
        params: { date: date ?? toISODate(new Date()) },
      })
      .then(unwrap),

  stats: (id: string) =>
    client
      .get<ApiResponse<{ habit: Habit; stats: HabitStats }>>(API_ENDPOINTS.HABITS.STATS(id))
      .then(unwrap)
      .then((data) => data.stats),

  heatmap: (id: string, days = 365) =>
    client
      .get<ApiResponse<HabitHeatmapEntry[]>>(API_ENDPOINTS.HABITS.HEATMAP(id), { params: { days } })
      .then(unwrap),

  /** Only the habits due today (user's timezone), each with `done_today`. */
  today: () =>
    client.get<ApiResponse<Habit[]>>(API_ENDPOINTS.HABITS.TODAY).then(unwrap),
}
