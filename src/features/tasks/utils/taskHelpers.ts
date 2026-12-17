import type { Task, TaskPriority, RecurrenceType } from '@/types/tasks'
import { formatDate, isOverdue, toISODate, today } from '@/utils/date'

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

// ── Datas ────────────────────────────────────────────────────────────────────

/** Dia YYYY-MM-DD a `days` dias de `from` (hoje, se não vier) */
export function dayFrom(days: number, from: string = today()): string {
  const d = new Date(`${from}T12:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

/** Primeiro dia que a regra aceita a partir de `from`: uma rotina de seg/qua não começa numa quinta. */
export function firstDayOfRule(from: string, rule: RecurrenceDraft): string {
  const accepted = rule.type === 'weekly' ? rule.days : rule.type === 'weekdays' ? [1, 2, 3, 4, 5] : []
  if (!accepted.length) return from
  for (let i = 0; i < 7; i++) {
    const day = dayFrom(i, from)
    if (accepted.includes(new Date(`${day}T12:00:00`).getDay())) return day
  }
  return from
}

/** Dia em palavras: "Hoje", "Ontem", "Há 3 dias", "sábado", "12 de jan." */
export function dayLabel(date: string): string {
  const now = today()
  const days = Math.round((Date.parse(date) - Date.parse(now)) / 86_400_000)
  if (days === 0) return 'Hoje'
  if (days === 1) return 'Amanhã'
  if (days === -1) return 'Ontem'
  if (days < 0 && days > -7) return `Há ${-days} dias`
  if (days > 0 && days < 7) return formatDate(date, { weekday: 'long' })
  const year = date.slice(0, 4) === now.slice(0, 4) ? undefined : 'numeric'
  return formatDate(date, { day: 'numeric', month: 'short', year })
}

// ── Estado ───────────────────────────────────────────────────────────────────

export function isTaskOpen(task: Task): boolean {
  return task.status === 'pending' || task.status === 'in_progress'
}

/** Atrasada = o DIA passou. A tarefa de hoje, com ou sem horário, só atrasa amanhã. */
export function isTaskOverdue(task: Task): boolean {
  return !!task.due_date && isTaskOpen(task) && isOverdue(task.due_date)
}

export function isTaskRecurring(task: Task): boolean {
  return !!task.recurrence_type && task.recurrence_type !== 'none'
}

/** Linhas do cartão de campos (TaskFieldsCard) */
export type TaskFieldId = 'date' | 'time' | 'recurrence' | 'list' | 'priority' | 'estimate'

// ── Abas, filtro por lista e grupos ──────────────────────────────────────────

export const TASK_VIEWS = ['all', 'today', 'upcoming', 'overdue', 'completed'] as const
export type TaskViewId = (typeof TASK_VIEWS)[number]

/** Filtro por lista: null = todas; NO_LIST = só as sem lista; senão, o id da lista */
export type TaskListFilter = string | null
export const NO_LIST = 'none'

export function tasksInList(tasks: Task[], filter: TaskListFilter): Task[] {
  if (filter === null) return tasks
  return tasks.filter((t) => (filter === NO_LIST ? !t.task_list_id : t.task_list_id === filter))
}

/** O que cada aba mostra. "Hoje" também traz as já feitas do dia. */
export function tasksInView(tasks: Task[], view: TaskViewId): Task[] {
  const now = today()
  switch (view) {
    case 'today':
      return tasks.filter((t) => t.due_date === now && t.status !== 'cancelled')
    case 'upcoming':
      return tasks.filter((t) => isTaskOpen(t) && !!t.due_date && t.due_date > now)
    case 'overdue':
      return tasks.filter(isTaskOverdue)
    case 'completed':
      return tasks.filter((t) => t.status === 'completed')
    default:
      return tasks.filter(isTaskOpen)
  }
}

const PRIORITY_ORDER: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 }

/** Ordem dentro de um grupo: dia, horário (sem horário por último), prioridade e posição */
export function compareTasks(a: Task, b: Task): number {
  return (
    (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') ||
    (a.due_time ?? '99').localeCompare(b.due_time ?? '99') ||
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
    a.order - b.order
  )
}

export interface TaskGroup {
  id: string
  label: string
  tasks: Task[]
}

/** Grupos da tela: por período do dia em "Hoje", por prazo nas outras abas */
export function groupTasks(tasks: Task[], view: TaskViewId): TaskGroup[] {
  const now = today()
  const tomorrow = dayFrom(1, now)
  const week = dayFrom(7, now)
  const hour = (t: Task) => Number(t.due_time?.slice(0, 2))
  const done = (t: Task) => t.status === 'completed'

  const rules: [id: string, label: string, test: (t: Task) => boolean][] =
    view === 'today'
      ? [
          ['done', 'Feitas', done],
          ['morning', 'Manhã', (t) => hour(t) < 12],
          ['afternoon', 'Tarde', (t) => hour(t) < 18],
          ['evening', 'Noite', (t) => hour(t) >= 18],
          ['no-time', 'Sem horário', () => true],
        ]
      : [
          ['done', 'Concluídas', done],
          ['no-date', 'Sem data', (t) => !t.due_date],
          ['overdue', 'Atrasadas', (t) => t.due_date! < now],
          ['today', 'Hoje', (t) => t.due_date === now],
          ['tomorrow', 'Amanhã', (t) => t.due_date === tomorrow],
          ['week', 'Próximos 7 dias', (t) => t.due_date! <= week],
          ['later', 'Mais para frente', () => true],
        ]
  const order =
    view === 'today'
      ? ['morning', 'afternoon', 'evening', 'no-time', 'done']
      : ['overdue', 'today', 'tomorrow', 'week', 'later', 'no-date', 'done']

  const groups = new Map<string, TaskGroup>(rules.map(([id, label]) => [id, { id, label, tasks: [] }]))
  for (const task of tasks) {
    const rule = rules.find(([, , test]) => test(task))
    if (rule) groups.get(rule[0])!.tasks.push(task)
  }
  for (const group of groups.values()) {
    // Concluídas: a mais recente primeiro
    if (group.id === 'done') group.tasks.sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
    else group.tasks.sort(compareTasks)
  }
  return order.map((id) => groups.get(id)!).filter((g) => g.tasks.length > 0)
}
