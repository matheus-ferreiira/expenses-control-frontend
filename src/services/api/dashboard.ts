import { client, unwrap } from './client'
import { API_ENDPOINTS } from '@/constants/api'
import type { ApiResponse } from '@/types/api'
import type { DashboardData } from '@/types/dashboard'
import type { Task } from '@/types/tasks'

export type { DashboardData } from '@/types/dashboard'

export const dashboardApi = {
  /** Everything "Hoje" shows, in one call (numbers and dates from the backend) */
  get: () => client.get<ApiResponse<DashboardData>>(API_ENDPOINTS.DASHBOARD).then(unwrap),

  // Quick actions on Hoje's task rows. Paths follow the tasks API (PATCH /tasks/{id}/complete|reopen, PUT /tasks/{id}).
  completeTask: (id: string) =>
    client.patch<ApiResponse<Task>>(`${API_ENDPOINTS.TASKS.DETAIL(id)}/complete`).then(unwrap),

  reopenTask: (id: string) =>
    client.patch<ApiResponse<Task>>(`${API_ENDPOINTS.TASKS.DETAIL(id)}/reopen`).then(unwrap),

  /** Moves the task to another day, keeping its time when it has one */
  moveTask: (id: string, dueDate: string, dueTime: string | null) =>
    client
      .put<ApiResponse<Task>>(API_ENDPOINTS.TASKS.DETAIL(id), {
        due_date: dueDate,
        ...(dueTime ? { due_time: dueTime } : {}),
      })
      .then(unwrap),
}
