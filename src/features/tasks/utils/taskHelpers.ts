import type { Task, TaskStatus, TaskPriority, RecurrenceType } from '@/types/tasks'
import { isOverdue, isToday, isTomorrow, formatRelative, formatDate } from '@/utils/date'

// ── Repetição ────────────────────────────────────────────────────────────────

export type RecurrenceUnit = 'days' | 'weeks' | 'months' | 'years'

/** Estado editável da repetição (o backend guarda em recurrence_type + recurrence_config) */
export interface RecurrenceDraft {
  type: RecurrenceType
  /** Semanal: 0 = dom … 6 = sáb */
  days: number[]
  /** Personalizado: a cada N unidades */
  interval: number
  unit: RecurrenceUnit
}

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: 'Não repete',
  daily: 'Todo dia',
  weekly: 'Toda semana',
  monthly: 'Todo mês',
  yearly: 'Todo ano',
  weekdays: 'Dias úteis',
  custom: 'Personalizado',
}

export const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const UNIT_LABELS: Record<RecurrenceUnit, [string, string]> = {
  days: ['dia', 'dias'],
  weeks: ['semana', 'semanas'],
  months: ['mês', 'meses'],
  years: ['ano', 'anos'],
}

export function unitLabel(unit: RecurrenceUnit, n: number): string {
  return UNIT_LABELS[unit][n === 1 ? 0 : 1]
}

export function recurrenceDraftFrom(
  type: RecurrenceType | null | undefined,
  config: Record<string, unknown> | null | undefined,
): RecurrenceDraft {
  const rawDays = Array.isArray(config?.days_of_week) ? (config.days_of_week as unknown[]) : []
  const unit = config?.interval_unit
  return {
    type: type ?? 'none',
    days: rawDays.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    interval: Math.max(1, Number(config?.interval) || 1),
    unit: unit === 'weeks' || unit === 'months' || unit === 'years' ? unit : 'days',
  }
}

/** Config que vai para a API (null quando o tipo não tem regra extra) */
export function recurrenceConfigFrom(draft: RecurrenceDraft): Record<string, unknown> | null {
  if (draft.type === 'weekly' && draft.days.length) {
    return { days_of_week: [...draft.days].sort((a, b) => a - b) }
  }
  if (draft.type === 'custom') {
    return { interval: Math.max(1, Math.floor(draft.interval) || 1), interval_unit: draft.unit }
  }
  return null
}

/** Texto curto da regra: "Toda semana · seg, qua", "A cada 3 dias" */
export function describeRecurrence(
  type: RecurrenceType | null | undefined,
  config: Record<string, unknown> | null | undefined,
): string {
  const draft = recurrenceDraftFrom(type, config)
  if (draft.type === 'weekly' && draft.days.length) {
    const days = [...draft.days].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d])
    return `Toda semana · ${days.join(', ')}`
  }
  if (draft.type === 'custom') {
    return draft.interval === 1
      ? `A cada ${unitLabel(draft.unit, 1)}`
      : `A cada ${draft.interval} ${unitLabel(draft.unit, draft.interval)}`
  }
  return RECURRENCE_LABELS[draft.type]
}

export function sameRecurrence(a: RecurrenceDraft, b: RecurrenceDraft): boolean {
  return (
    a.type === b.type &&
    JSON.stringify(recurrenceConfigFrom(a)) === JSON.stringify(recurrenceConfigFrom(b))
  )
}

export function formatEstimate(min: number): string {
  if (min >= 60) {
    const h = Math.floor(min / 60)
    const m = min % 60
    return m ? `${h}h ${m}min` : `${h}h`
  }
  return `${min}min`
}

/** Primeira mensagem de validação que o backend devolveu (422), se houver */
export function firstApiError(e: unknown): string | null {
  const errors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response
    ?.data?.errors
  if (!errors) return null
  const first = Object.values(errors)[0]
  return first?.[0] ?? null
}

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  urgent: 0,
  high:   1,
  normal: 2,
  low:    3,
}

export type SortField = 'priority' | 'due_date' | 'created_at' | 'title' | 'order'
export type SortDirection = 'asc' | 'desc'

export function groupByStatus(tasks: Task[]): Record<TaskStatus, Task[]> {
  return tasks.reduce(
    (acc, task) => {
      acc[task.status].push(task)
      return acc
    },
    { pending: [], in_progress: [], completed: [], cancelled: [] } as Record<TaskStatus, Task[]>,
  )
}

export function sortTasks(tasks: Task[], field: SortField, direction: SortDirection): Task[] {
  return [...tasks].sort((a, b) => {
    let cmp = 0

    switch (field) {
      case 'priority':
        cmp = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
        break
      case 'due_date':
        if (!a.due_date && !b.due_date) cmp = 0
        else if (!a.due_date) cmp = 1
        else if (!b.due_date) cmp = -1
        else cmp = new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        break
      case 'created_at':
        cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        break
      case 'title':
        cmp = a.title.localeCompare(b.title, 'pt-BR')
        break
      case 'order':
        cmp = a.order - b.order
        break
    }

    return direction === 'asc' ? cmp : -cmp
  })
}

export function isTaskOverdue(task: Task): boolean {
  if (!task.due_date) return false
  if (task.status === 'completed' || task.status === 'cancelled') return false
  return isOverdue(task.due_date)
}

export function isTaskDueToday(task: Task): boolean {
  if (!task.due_date) return false
  return isToday(task.due_date)
}

export function isTaskDueTomorrow(task: Task): boolean {
  if (!task.due_date) return false
  return isTomorrow(task.due_date)
}

export function formatDueDate(dueDate: string | null): string {
  if (!dueDate) return ''
  if (isToday(dueDate)) return 'Hoje'
  if (isTomorrow(dueDate)) return 'Amanhã'
  return formatRelative(dueDate)
}

export function formatDueDateShort(dueDate: string | null): string {
  if (!dueDate) return ''
  if (isToday(dueDate)) return 'Hoje'
  if (isTomorrow(dueDate)) return 'Amanhã'
  return formatDate(dueDate, { day: '2-digit', month: 'short' })
}

export function getSubtaskProgress(task: Task): number {
  if (task.subtasks_count === 0) return 0
  return Math.round((task.completed_subtasks_count / task.subtasks_count) * 100)
}
