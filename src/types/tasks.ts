export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent'
export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'weekdays' | 'custom'

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pendente',
  in_progress: 'Em progresso',
  completed: 'Concluída',
  cancelled: 'Cancelada',
}

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Baixa',
  normal: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
}

export interface TaskLabel {
  id: string
  name: string
  color: string
}

export interface TaskList {
  id: string
  name: string
  color: string | null
  icon: string | null
  position: number
  is_default: boolean
  tasks_count?: number
}

export interface TaskTag {
  id: string
  name: string
  color: string | null
}

export interface Subtask {
  id: string
  title: string
  is_completed: boolean
  completed_at: string | null
  position: number
  created_at: string
}

export interface Task {
  id: string
  user_id: string
  parent_task_id: string | null
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  due_time: string | null
  completed_at: string | null
  order: number
  is_archived: boolean
  task_list_id: string | null
  task_list?: TaskList | null
  estimated_minutes: number | null
  recurrence_type: RecurrenceType
  recurrence_config: Record<string, unknown> | null
  next_occurrence_date: string | null
  labels: TaskLabel[]
  tags: TaskTag[]
  subtasks: Subtask[]
  subtasks_count: number
  completed_subtasks_count: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface RecurrenceHistoryEntry {
  id: string
  completed_at: string | null
  due_date: string | null
}

export interface RecurrenceHistory {
  total_count: number
  completed_count: number
  completion_rate: number
  current_streak: number
  recent_completions: RecurrenceHistoryEntry[]
}

/** Campos da tarefa além de título e anotações: os mesmos ao criar e ao editar (TaskFieldsCard) */
export interface TaskFields {
  due_date: string | null
  due_time: string | null
  recurrence_type: RecurrenceType
  recurrence_config: Record<string, unknown> | null
  task_list_id: string | null
  priority: TaskPriority
  estimated_minutes: number | null
}

export interface CreateTaskPayload extends Partial<TaskFields> {
  title: string
  description?: string | null
  status?: TaskStatus
}

/**
 * Atualização parcial: só vai o que mudou. `null` limpa o campo (descrição, data, horário,
 * lista, estimativa, regra de repetição); `undefined` some do JSON e o backend mantém o valor.
 * Concluir/reabrir usam tasksApi.complete/reopen (o PUT com status também funciona).
 */
export interface UpdateTaskPayload extends Partial<TaskFields> {
  title?: string
  description?: string | null
  status?: TaskStatus
}

/** Excluir uma tarefa que se repete: só este dia ou a rotina inteira (o que já foi feito fica) */
export type TaskDeleteScope = 'occurrence' | 'series'

export interface UpdateSubtaskPayload {
  title?: string
  is_completed?: boolean
  position?: number
}

export interface TaskFilters {
  status?: TaskStatus
  /** 1 = só em aberto (pendente + em andamento) */
  open?: 0 | 1
  priority?: TaskPriority
  label_id?: string
  list_id?: string
  period?: 'today' | 'upcoming' | 'overdue' | 'no_date'
  due_date?: string
  search?: string
  archived?: 0 | 1
  sort_by?: 'position' | 'due_date' | 'created_at' | 'priority' | 'title' | 'completed_at'
  sort_direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}
