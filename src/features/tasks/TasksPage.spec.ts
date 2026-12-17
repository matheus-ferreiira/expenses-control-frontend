import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TasksPage from '@/pages/tasks/TasksPage.vue'
import TaskRecurrencePicker from './components/TaskRecurrencePicker.vue'
import { taskListsApi } from '@/services/api/taskLists'
import { tasksApi } from '@/services/api/tasks'
import { today } from '@/utils/date'
import { dayFrom } from './utils/taskHelpers'
import type { Task, TaskFilters } from '@/types/tasks'

vi.mock('@/services/api/tasks', () => ({
  tasksApi: {
    list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
    complete: vi.fn(), reopen: vi.fn(), recurrenceHistory: vi.fn(),
    subtasks: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  },
}))
vi.mock('@/services/api/taskLists', () => ({
  taskListsApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => toasts }))

const route = reactive({ name: 'tasks', query: {} as Record<string, string | undefined> })
const replace = vi.fn(async (to: { query: Record<string, string | undefined> }) => {
  route.query = JSON.parse(JSON.stringify(to.query))
})
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace }),
}))

const home = { id: 'casa', name: 'Casa', color: null, icon: null, position: 1, is_default: false }

function task(over: Partial<Task>): Task {
  return {
    id: 'x', user_id: 'u1', parent_task_id: null, title: 'X', description: null, status: 'pending', priority: 'normal',
    due_date: null, due_time: null, completed_at: null, order: 1, is_archived: false, task_list_id: null, task_list: null,
    estimated_minutes: null, recurrence_type: 'none', recurrence_config: null, next_occurrence_date: null,
    labels: [], tags: [], subtasks: [], subtasks_count: 0, completed_subtasks_count: 0,
    created_at: '', updated_at: '', deleted_at: null, ...over,
  }
}

let db: Task[]
let wrapper: VueWrapper

async function open(query: Record<string, string> = {}) {
  route.query = query
  wrapper = mount(TasksPage, {
    attachTo: document.body,
    global: { stubs: { PageHeader: { template: '<div><slot name="actions" /></div>' } } },
  })
  await flushPromises()
}

/** Sheets e menus vão para o <body> */
function button(label: string | RegExp, root: ParentNode = document): HTMLButtonElement {
  const matches = (text: string | null | undefined) =>
    typeof label === 'string' ? text?.trim() === label : label.test(text?.trim() ?? '')
  const found = [...root.querySelectorAll('button')].find((b) => matches(b.getAttribute('aria-label')) || matches(b.textContent))
  if (!found) throw new Error(`No button "${label}"`)
  return found
}
async function click(label: string | RegExp, root?: ParentNode) {
  button(label, root).click()
  await flushPromises()
}
async function type(selector: string, value: string, event = 'input') {
  const field = document.querySelector<HTMLInputElement>(selector)!
  field.value = value
  field.dispatchEvent(new Event(event, { bubbles: true }))
  await flushPromises()
}
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!
const lastUpdate = () => vi.mocked(tasksApi.update).mock.lastCall

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  localStorage.clear()
  window.matchMedia = ((media: string) => ({
    matches: false, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia

  db = [
    task({ id: 'ração', title: 'Comprar ração', due_date: dayFrom(1), task_list_id: 'casa', task_list: home }),
    task({ id: 'relatório', title: 'Relatório', description: 'Com gráfico', due_date: today(), due_time: '15:30', estimated_minutes: 45 }),
    task({ id: 'ontem', title: 'Alongar', due_date: dayFrom(-1), recurrence_type: 'daily', parent_task_id: 'raiz' }),
    task({ id: 'agora', title: 'Alongar', due_date: today(), recurrence_type: 'daily', parent_task_id: 'raiz' }),
    task({ id: 'feita', title: 'Feita', status: 'completed', completed_at: new Date().toISOString() }),
  ]
  vi.mocked(taskListsApi.list).mockResolvedValue([home])
  vi.mocked(tasksApi.list).mockImplementation(async (filters?: TaskFilters) => {
    const data = db.filter((t) => (filters?.open ? t.status === 'pending' : t.status === 'completed'))
    return { data: structuredClone(data), meta: { current_page: 1, last_page: 1, per_page: 500, total: data.length } } as never
  })
  vi.mocked(tasksApi.update).mockImplementation(
    async (id, patch) => ({ ...db.find((t) => t.id === id)!, ...patch }) as Task,
  )
  vi.mocked(tasksApi.create).mockImplementation(async (payload) => task({ id: 'nova', ...payload } as Partial<Task>))
  vi.mocked(tasksApi.recurrenceHistory).mockResolvedValue({
    total_count: 0, completed_count: 0, completion_rate: 0, current_streak: 0, recent_completions: [],
  })
})
afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})

describe('TasksPage', () => {
  it('filtra pela lista da URL e já cria nela', async () => {
    await open({ view: 'all', list: 'casa' })
    expect(wrapper.text()).toContain('Comprar ração')
    expect(wrapper.text()).not.toContain('Relatório')

    await click('Nova tarefa')
    await type('#task-title', 'Trocar a lâmpada')
    await click('Criar tarefa')
    expect(tasksApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Trocar a lâmpada', task_list_id: 'casa', due_date: null, description: null }),
    )
  })

  it('uma lista que não existe mais não esconde as tarefas', async () => {
    await open({ list: 'apagada' })
    expect(wrapper.text()).toContain('Relatório')
  })

  it('na aba Hoje, a tarefa nova já vem com a data de hoje', async () => {
    await open({ view: 'today' })
    await click('Nova tarefa')
    await type('#task-title', 'Ligar para o banco')
    await click('Criar tarefa')
    expect(vi.mocked(tasksApi.create).mock.lastCall![0].due_date).toBe(today())
  })

  it('uma repetição sem data começa hoje, e desistir dela volta a ficar sem data', async () => {
    await open({ view: 'all' })
    await click('Nova tarefa')
    await type('#task-title', 'Alongar')
    await click(/^Repetir/)
    await click('Todo dia')
    await click('Não repete')
    await click('Todo mês')
    await click('Criar tarefa')
    expect(vi.mocked(tasksApi.create).mock.lastCall![0]).toMatchObject({ recurrence_type: 'monthly', due_date: today() })

    await click('Nova tarefa')
    await type('#task-title', 'Solta')
    await click(/^Repetir/)
    await click('Todo dia')
    await click('Não repete')
    await click('Criar tarefa')
    expect(vi.mocked(tasksApi.create).mock.lastCall![0]).toMatchObject({ recurrence_type: 'none', due_date: null })
  })

  it('concluir pode ser desfeito, e as subtarefas que fechou reabrem', async () => {
    db[1]!.subtasks = [
      { id: 's1', title: 'Feita', is_completed: true, completed_at: '', position: 1, created_at: '' },
      { id: 's2', title: 'Aberta', is_completed: false, completed_at: null, position: 2, created_at: '' },
    ]
    vi.mocked(tasksApi.complete).mockResolvedValue({ ...db[1]!, status: 'completed', completed_at: new Date().toISOString() })
    vi.mocked(tasksApi.reopen).mockResolvedValue(db[1]!)
    await open({ view: 'all' })

    await click('Concluir Relatório')
    expect(wrapper.text()).not.toContain('Relatório')

    toasts.success.mock.lastCall![2].onClick()
    await flushPromises()
    expect(tasksApi.reopen).toHaveBeenCalledWith('relatório', ['s2'])
    expect(wrapper.text()).toContain('Relatório')
  })

  it('abre a tarefa do link e limpa a URL', async () => {
    await open({ task: 'relatório' })
    expect(dialog().textContent).toContain('Com gráfico')
    expect(route.query.task).toBeUndefined()
  })

  it('avisa quando a tarefa do link não existe', async () => {
    vi.mocked(tasksApi.get).mockRejectedValue(new Error('404'))
    await open({ task: 'sumiu' })
    expect(toasts.info).toHaveBeenCalledWith('Essa tarefa não existe mais')
    expect(dialog()).toBeNull()
  })
})

describe('detalhe da tarefa', () => {
  it('limpa anotações e data com null (undefined não chegava ao backend)', async () => {
    await open({ task: 'relatório' })
    await click('Editar anotações')
    await type('textarea[aria-label="Anotações"]', '  ')
    document.querySelector('textarea')!.dispatchEvent(new Event('blur'))
    await flushPromises()
    expect(lastUpdate()).toEqual(['relatório', { description: null }])

    await click(/^Data/)
    await click('Sem data', dialog())
    expect(lastUpdate()).toEqual(['relatório', { due_date: null, due_time: null }])
  })

  it('a resposta de uma mudança não desfaz a seguinte, e um erro volta só o que falhou', async () => {
    await open({ task: 'relatório' })
    const replies: { ok: (t: Task) => void; fail: (e: Error) => void }[] = []
    vi.mocked(tasksApi.update).mockImplementation(() => new Promise((ok, fail) => replies.push({ ok, fail })))
    const value = (label: RegExp) => button(label, dialog()).textContent

    await click(/^Prioridade/)
    await click('Urgente')
    await click(/^Lista/, dialog())
    await click('Casa', dialog())
    expect(replies).toHaveLength(1) // a segunda espera a primeira

    replies[0]!.ok({ ...db[1]!, priority: 'urgent' })
    await flushPromises()
    expect(value(/^Lista/)).toContain('Casa')

    replies[1]!.fail(new Error('500'))
    await flushPromises()
    expect(value(/^Lista/)).toContain('Sem lista')
    expect(value(/^Prioridade/)).toContain('Urgente')
    expect(toasts.error).toHaveBeenCalledWith('Não deu para salvar')
  })

  it('edita horário, lista, prioridade e tempo estimado depois de criada', async () => {
    await open({ task: 'relatório' })
    await click(/^Horário/)
    await type('input[type="time"]', '18:45')
    expect(tasksApi.update).not.toHaveBeenCalled() // horário espera o Salvar
    await click('Salvar')
    expect(lastUpdate()).toEqual(['relatório', { due_time: '18:45' }])

    await click(/^Lista/, dialog())
    await click('Casa', dialog())
    expect(lastUpdate()).toEqual(['relatório', { task_list_id: 'casa' }])

    await click(/^Prioridade/)
    await click('Urgente')
    expect(lastUpdate()).toEqual(['relatório', { priority: 'urgent' }])

    await click(/^Tempo estimado/)
    await click('Sem estimativa')
    expect(lastUpdate()).toEqual(['relatório', { estimated_minutes: null }])
  })

  it('passa a repetir a partir do primeiro dia que a regra aceita', async () => {
    await open({ task: 'relatório' })
    await click(/^Repetir/)
    const tomorrowWeekday = new Date(`${dayFrom(1)}T12:00:00`).getDay()
    wrapper.getComponent(TaskRecurrencePicker).vm.$emit('update:modelValue', {
      type: 'weekly', days: [tomorrowWeekday], interval: 1, unit: 'days',
    })
    await flushPromises()
    await click('Salvar repetição')
    expect(lastUpdate()).toEqual([
      'relatório',
      { recurrence_type: 'weekly', recurrence_config: { days_of_week: [tomorrowWeekday] }, due_date: dayFrom(1) },
    ])
  })

  it('parar de repetir vale para todas as ocorrências na tela', async () => {
    await open({ task: 'ontem' })
    await click(/^Repetir/)
    await click('Não repete')
    await click('Salvar repetição')
    expect(lastUpdate()).toEqual(['ontem', { recurrence_type: 'none', recurrence_config: null }])
    expect(wrapper.findAll('[aria-label="Repete"]')).toHaveLength(0)
  })

  it('ao excluir uma rotina, pergunta se é só esta ou a rotina inteira', async () => {
    await open({ task: 'agora' })
    await click('Excluir tarefa')
    expect(tasksApi.delete).not.toHaveBeenCalled()
    await click(/^Toda a rotina/)
    expect(tasksApi.delete).toHaveBeenCalledWith('agora', 'series')
    expect(wrapper.text()).not.toContain('Alongar')
  })

  it('excluir só uma ocorrência mantém as outras', async () => {
    await open({ task: 'agora' })
    await click('Excluir tarefa')
    await click(/^Só esta/)
    expect(tasksApi.delete).toHaveBeenCalledWith('agora', 'occurrence')
    expect(wrapper.text()).toContain('Alongar')
  })
})
