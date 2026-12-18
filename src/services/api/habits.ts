import { client, unwrap, unwrapPaginated } from './client'
import { API_ENDPOINTS } from '@/constants/api'
import type { ApiResponse, PaginatedResponse } from '@/types/api'
import type { Habit, HabitHeatmapEntry, CreateHabitPayload, UpdateHabitPayload } from '@/types/habits'

export const habitsApi = {
  list: (params?: { per_page?: number; archived?: boolean }) =>
    client
      .get<PaginatedResponse<Habit>>(API_ENDPOINTS.HABITS.BASE, {
        params: { ...params, archived: params?.archived ? 1 : undefined },
      })
      .then(unwrapPaginated),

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

  /** Marks a day (YYYY-MM-DD). Future days and days before start_date are refused. */
  log: (id: string, date: string) =>
    client
      .post<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.LOG(id), { completed_date: date })
      .then(unwrap),

  /** Unmarks a day and returns the updated habit. */
  unlog: (id: string, date: string) =>
    client
      .delete<ApiResponse<Habit>>(API_ENDPOINTS.HABITS.LOG(id), { params: { date } })
      .then(unwrap),

  /** One entry per day, oldest first, ending today (up to 730 days). */
  heatmap: (id: string, days: number) =>
    client
      .get<ApiResponse<HabitHeatmapEntry[]>>(API_ENDPOINTS.HABITS.HEATMAP(id), { params: { days } })
      .then(unwrap),
}
