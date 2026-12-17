import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Task } from '@/types/tasks'
import {
  NO_LIST,
  dayLabel,
  firstDayOfRule,
  groupTasks,
  isTaskOverdue,
  recurrenceDraftFrom,
  tasksInList,
  tasksInView,
} from './taskHelpers'

function task(over: Partial<Task>): Task {
  return {
    id: over.title ?? 't',
    title: 't',
    status: 'pending',
    priority: 'normal',
    due_date: null,
    due_time: null,
    completed_at: null,
    order: 1,
    task_list_id: null,
    recurrence_type: 'none',
    ...over,
  } as Task
}
const titles = (tasks: Task[]) => tasks.map((t) => t.title)

// Quinta-feira, 22h: em UTC já seria sexta
beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 17, 22, 0) }))
afterEach(() => vi.useRealTimers())

const late = task({ title: 'atrasada', due_date: '2026-12-16' })
const now = task({ title: 'hoje', due_date: '2026-12-17' })
const tomorrow = task({ title: 'amanhã', due_date: '2026-12-18' })
const far = task({ title: 'longe', due_date: '2027-02-01' })
const loose = task({ title: 'sem data' })
const doneToday = task({ title: 'feita', due_date: '2026-12-17', status: 'completed', completed_at: '2026-12-17T10:00:00Z' })
const doneBefore = task({ title: 'feita antes', due_date: '2026-12-01', status: 'completed', completed_at: '2026-12-02T10:00:00Z' })
const all = [far, late, doneBefore, doneToday, tomorrow, now, loose]

describe('tasksInView', () => {
  it('a tarefa de hoje não está atrasada, mesmo tarde da noite', () => {
    expect(isTaskOverdue(now)).toBe(false)
    expect(titles(tasksInView(all, 'overdue'))).toEqual(['atrasada'])
  })

  it('"Próximas" traz tudo o que tem data depois de hoje, não só a semana', () => {
    expect(titles(tasksInView(all, 'upcoming'))).toEqual(['longe', 'amanhã'])
  })

  it('"Hoje" inclui as já feitas do dia e "Todas" só o que está em aberto', () => {
    expect(titles(tasksInView(all, 'today'))).toEqual(['feita', 'hoje'])
    expect(titles(tasksInView(all, 'all'))).toEqual(['longe', 'atrasada', 'amanhã', 'hoje', 'sem data'])
  })
})

describe('groupTasks', () => {
  it('agrupa por prazo, na ordem em que precisam de atenção', () => {
    const groups = groupTasks(tasksInView(all, 'all'), 'all')
    expect(groups.map((g) => [g.id, titles(g.tasks)])).toEqual([
      ['overdue', ['atrasada']],
      ['today', ['hoje']],
      ['tomorrow', ['amanhã']],
      ['later', ['longe']],
      ['no-date', ['sem data']],
    ])
  })

  it('ordena pelo dia, depois pelo horário e pela prioridade', () => {
    const day = { due_date: '2026-12-20' }
    const [group] = groupTasks(
      [
        task({ title: 'c', ...day }),
        task({ title: 'b', ...day, priority: 'urgent' }),
        task({ title: 'a', ...day, due_time: '09:00' }),
        task({ title: 'antes', due_date: '2026-12-19' }),
      ],
      'all',
    )
    expect(titles(group!.tasks)).toEqual(['antes', 'a', 'b', 'c'])
  })

  it('em "Hoje" separa por período e deixa as feitas no fim', () => {
    const today = { due_date: '2026-12-17' }
    const groups = groupTasks(
      [doneToday, task({ ...today, due_time: '19:00' }), task({ ...today, due_time: '08:00' }), now, task({ ...today, due_time: '12:00' })],
      'today',
    )
    expect(groups.map((g) => g.id)).toEqual(['morning', 'afternoon', 'evening', 'no-time', 'done'])
  })

  it('mostra a concluída mais recente primeiro', () => {
    const [group] = groupTasks([doneBefore, doneToday], 'completed')
    expect(titles(group!.tasks)).toEqual(['feita', 'feita antes'])
  })
})

it('filtra por lista, sem lista ou todas', () => {
  const home = task({ title: 'casa', task_list_id: 'l1' })
  expect(titles(tasksInList([home, loose], 'l1'))).toEqual(['casa'])
  expect(titles(tasksInList([home, loose], NO_LIST))).toEqual(['sem data'])
  expect(tasksInList([home, loose], null)).toHaveLength(2)
})

describe('firstDayOfRule', () => {
  const weekly = (days: number[]) => recurrenceDraftFrom('weekly', { days_of_week: days })
  it('adia o começo até um dia que a regra aceita', () => {
    expect(firstDayOfRule('2026-12-17', weekly([1, 3]))).toBe('2026-12-21')
    expect(firstDayOfRule('2026-12-17', weekly([4]))).toBe('2026-12-17')
    expect(firstDayOfRule('2026-12-19', recurrenceDraftFrom('weekdays', null))).toBe('2026-12-21')
  })
  it('não mexe no dia quando a regra não escolhe dias da semana', () => {
    expect(firstDayOfRule('2026-12-19', recurrenceDraftFrom('daily', null))).toBe('2026-12-19')
    expect(firstDayOfRule('2026-12-19', weekly([]))).toBe('2026-12-19')
  })
})

it('escreve o dia em palavras', () => {
  expect(dayLabel('2026-12-17')).toBe('Hoje')
  expect(dayLabel('2026-12-18')).toBe('Amanhã')
  expect(dayLabel('2026-12-16')).toBe('Ontem')
  expect(dayLabel('2026-12-14')).toBe('Há 3 dias')
  expect(dayLabel('2026-12-21')).toBe('segunda-feira')
  expect(dayLabel('2027-02-01')).toContain('2027')
})
