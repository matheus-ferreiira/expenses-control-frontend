import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { tasksApi } from '@/services/api/tasks'
import type {
  Task,
  TaskDeleteScope,
  TaskStatus,
  Subtask,
  CreateTaskPayload,
  UpdateTaskPayload,
  TaskFilters,
} from '@/types/tasks'

/** Máximo por página aceito pelo backend: as tarefas em aberto são buscadas página a página até o fim. */
const OPEN_PAGE_SIZE = 500
/** Concluídas: só as mais recentes (a aba Concluídas e o resumo do dia não precisam do histórico todo). */
export const COMPLETED_LIMIT = 100

export const useTaskStore = defineStore('tasks', () => {
  const tasks = ref<Task[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const total = ref(0)

  const pendingTasks = computed(() => tasks.value.filter((t) => t.status === 'pending'))
  // Atrasada = o DIA passou (comparação por string local, nunca via new Date(date-only) — UTC shift)
  const overdueTasks = computed(() => {
    const today = new Date().toLocaleDateString('en-CA')
    return tasks.value.filter(
      (t) =>
        t.due_date &&
        t.due_date < today &&
        t.status !== 'completed' &&
        t.status !== 'cancelled',
    )
  })

  const tasksByDate = computed(() => {
    const groups: Record<string, Task[]> = {}
    for (const task of tasks.value) {
      const key = task.due_date ?? 'no_date'
      if (!groups[key]) groups[key] = []
      groups[key].push(task)
    }
    return groups
  })

  const todayProgress = computed(() => {
    const today = new Date().toLocaleDateString('en-CA')
    const todayTasks = tasks.value.filter(
      (t) => t.due_date && t.due_date.slice(0, 10) === today && t.status !== 'cancelled',
    )
    const completed = todayTasks.filter((t) => t.status === 'completed').length
    const total = todayTasks.length
    return { total, completed, percent: total > 0 ? Math.round((completed / total) * 100) : 0 }
  })

  const tasksByPeriod = computed(() => {
    const today = new Date().toLocaleDateString('en-CA')
    return {
      today: tasks.value.filter(
        (t) => t.due_date && t.due_date.slice(0, 10) === today,
      ),
      upcoming: tasks.value.filter(
        (t) =>
          t.due_date &&
          t.due_date.slice(0, 10) > today &&
          t.status !== 'completed' &&
          t.status !== 'cancelled',
      ),
      overdue: tasks.value.filter(
        (t) =>
          t.due_date &&
          t.due_date.slice(0, 10) < today &&
          t.status !== 'completed' &&
          t.status !== 'cancelled',
      ),
      no_date: tasks.value.filter((t) => !t.due_date),
    }
  })

  // ── Carregamento ───────────────────────────────────────────────────────────
  // Pendentes e atrasadas nunca podem ficar de fora: as em aberto vêm inteiras (todas as páginas).
  // Das concluídas vêm as 100 mais recentes + as de hoje (para o resumo do dia bater).

  type ExtraFilters = Pick<TaskFilters, 'priority' | 'label_id' | 'list_id' | 'due_date' | 'search' | 'archived'>

  // Status, página e ordem são do carregamento; o chamador só pode restringir (lista, busca…)
  function extraFilters(filters?: TaskFilters): ExtraFilters {
    if (!filters) return {}
    const { priority, label_id, list_id, due_date, search, archived } = filters
    return { priority, label_id, list_id, due_date, search, archived }
  }

  async function loadAllOpen(extra: ExtraFilters = {}): Promise<Task[]> {
    const all: Task[] = []
    let page = 1
    let lastPage = 1
    do {
      const { data, meta } = await tasksApi.list({ ...extra, open: 1, per_page: OPEN_PAGE_SIZE, page })
      all.push(...data)
      lastPage = meta.last_page
      page++
    } while (page <= lastPage)
    return all
  }

  async function loadTasks(extra: ExtraFilters = {}): Promise<Task[]> {
    const [open, recentDone, doneToday] = await Promise.all([
      loadAllOpen(extra),
      tasksApi.list({
        ...extra,
        status: 'completed',
        sort_by: 'completed_at',
        sort_direction: 'desc',
        per_page: COMPLETED_LIMIT,
      }),
      tasksApi.list({ ...extra, status: 'completed', period: 'today', per_page: OPEN_PAGE_SIZE }),
    ])
    const byId = new Map<string, Task>()
    for (const t of [...open, ...recentDone.data, ...doneToday.data]) byId.set(t.id, t)
    return [...byId.values()]
  }

  // Ignora respostas antigas quando dois carregamentos se cruzam (tela + painel)
  let fetchSeq = 0

  async function fetchTasks(filters?: TaskFilters) {
    const seq = ++fetchSeq
    loading.value = true
    error.value = null
    try {
      const loaded = await loadTasks(extraFilters(filters))
      if (seq !== fetchSeq) return
      tasks.value = loaded
      total.value = loaded.length
    } catch (e: unknown) {
      if (seq !== fetchSeq) return
      error.value = 'Erro ao carregar tarefas'
      throw e
    } finally {
      if (seq === fetchSeq) loading.value = false
    }
  }

  /** Traz ocorrências novas de rotinas (geradas ao concluir) sem mexer nas tarefas já na tela. */
  async function pullNewOccurrences(): Promise<void> {
    try {
      const open = await loadAllOpen()
      const known = new Set(tasks.value.map((t) => t.id))
      const fresh = open.filter((t) => !known.has(t.id))
      if (fresh.length) {
        tasks.value = [...tasks.value, ...fresh]
        total.value = tasks.value.length
      }
    } catch {
      // A próxima ocorrência aparece no próximo carregamento
    }
  }

  function replaceTask(updated: Task) {
    const idx = tasks.value.findIndex((t) => t.id === updated.id)
    if (idx !== -1) tasks.value[idx] = updated
  }

  function inSeriesOf(task: Task): (t: Task) => boolean {
    const root = task.parent_task_id ?? task.id
    return (t) => (t.parent_task_id ?? t.id) === root
  }

  /** A regra de repetição é da rotina inteira: o backend muda todas as ocorrências, a tela acompanha. */
  function applyUpdate(updated: Task, patch: UpdateTaskPayload, latest = true) {
    if (latest) replaceTask(updated)
    if (patch.recurrence_type === undefined && patch.recurrence_config === undefined) return
    const { recurrence_type, recurrence_config } = updated
    tasks.value.filter(inSeriesOf(updated)).forEach((t) => Object.assign(t, { recurrence_type, recurrence_config }))
  }

  function patchLocal(id: string, patch: Partial<Task>): Task | null {
    const idx = tasks.value.findIndex((t) => t.id === id)
    if (idx === -1) return null
    const prev = { ...tasks.value[idx] } as Task
    tasks.value[idx] = { ...prev, ...patch }
    return prev
  }

  async function createTask(payload: CreateTaskPayload): Promise<Task> {
    try {
      const task = await tasksApi.create(payload)
      tasks.value.unshift(task)
      total.value++
      return task
    } catch (e: unknown) {
      error.value = 'Erro ao criar tarefa'
      throw e
    }
  }

  async function updateTask(id: string, payload: UpdateTaskPayload): Promise<Task> {
    try {
      const updated = await tasksApi.update(id, payload)
      applyUpdate(updated, payload)
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao atualizar tarefa'
      throw e
    }
  }

  /** `series` acaba com a rotina: saem as ocorrências em aberto e as concluídas param de repetir. */
  async function deleteTask(id: string, scope: TaskDeleteScope = 'occurrence') {
    try {
      const task = tasks.value.find((t) => t.id === id)
      await tasksApi.delete(id, scope)
      if (task && scope === 'series') {
        const inSeries = inSeriesOf(task)
        tasks.value = tasks.value
          .filter((t) => !inSeries(t) || t.status === 'completed')
          .map((t) => (inSeries(t) ? { ...t, recurrence_type: 'none', recurrence_config: null } : t))
      } else {
        tasks.value = tasks.value.filter((t) => t.id !== id)
      }
      total.value = tasks.value.length
    } catch (e: unknown) {
      error.value = 'Erro ao excluir tarefa'
      throw e
    }
  }

  const updateQueue = new Map<string, Promise<Task>>()

  /**
   * Mostra a mudança na hora e desfaz se o backend recusar. Mudanças seguidas na mesma tarefa vão uma de
   * cada vez, e só a resposta da última troca a tarefa na tela: a de uma anterior desfaria a mais nova.
   */
  async function optimisticUpdate(id: string, patch: UpdateTaskPayload): Promise<Task> {
    const prev = patchLocal(id, patch)
    if (!prev) return updateTask(id, patch)

    const before = updateQueue.get(id)?.catch(() => undefined)
    const request = Promise.resolve(before).then(() => tasksApi.update(id, patch))
    updateQueue.set(id, request)
    const isLatest = () => updateQueue.get(id) === request

    try {
      const updated = await request
      applyUpdate(updated, patch, isLatest())
      return updated
    } catch (e) {
      // Volta só os campos desta mudança
      const keys = Object.keys(patch) as (keyof UpdateTaskPayload & keyof Task)[]
      patchLocal(id, Object.fromEntries(keys.map((key) => [key, prev[key]])) as Partial<Task>)
      throw e
    } finally {
      if (isLatest()) updateQueue.delete(id)
    }
  }

  /**
   * Conclui pelo endpoint próprio (PATCH /complete): grava completed_at, fecha as subtarefas e gera
   * a próxima ocorrência da rotina, que entra na lista em seguida.
   */
  async function completeTask(id: string): Promise<Task> {
    const prev = patchLocal(id, { status: 'completed', completed_at: new Date().toISOString() })
    try {
      const updated = await tasksApi.complete(id)
      replaceTask(updated)
      if (updated.recurrence_type && updated.recurrence_type !== 'none') void pullNewOccurrences()
      return updated
    } catch (e) {
      if (prev) replaceTask(prev)
      error.value = 'Erro ao concluir tarefa'
      throw e
    }
  }

  /**
   * Reabre pelo endpoint próprio (PATCH /reopen): volta para pendente e limpa completed_at. As subtarefas
   * ficam como estão; o "Desfazer" passa as que a conclusão tinha acabado de fechar, para reabrirem junto.
   */
  async function reopenTask(id: string, subtaskIds: string[] = []): Promise<Task> {
    const prev = patchLocal(id, { status: 'pending', completed_at: null })
    try {
      const updated = await tasksApi.reopen(id, subtaskIds)
      replaceTask(updated)
      return updated
    } catch (e) {
      if (prev) replaceTask(prev)
      error.value = 'Erro ao reabrir tarefa'
      throw e
    }
  }

  async function toggleComplete(id: string): Promise<Task> {
    const task = tasks.value.find((t) => t.id === id)
    if (!task) throw new Error('Task not found')
    return task.status === 'completed' ? reopenTask(id) : completeTask(id)
  }

  async function changeStatus(id: string, status: TaskStatus): Promise<Task> {
    if (status === 'completed') return completeTask(id)
    const current = tasks.value.find((t) => t.id === id)
    if (status === 'pending' && current?.status === 'completed') return reopenTask(id)
    return optimisticUpdate(id, { status })
  }

  /** Lista excluída: as tarefas dela ficam sem lista (como no backend). */
  function clearList(listId: string) {
    for (const task of tasks.value) {
      if (task.task_list_id === listId) Object.assign(task, { task_list_id: null, task_list: null })
    }
  }

  /** Lista renomeada: atualiza o nome mostrado nas tarefas */
  function renameList(listId: string, name: string) {
    for (const task of tasks.value) {
      if (task.task_list?.id === listId) task.task_list = { ...task.task_list, name }
    }
  }

  async function archiveTask(id: string): Promise<void> {
    await tasksApi.archive(id)
    tasks.value = tasks.value.filter((t) => t.id !== id)
  }

  async function reorderTasks(ids: string[]): Promise<void> {
    const prev = [...tasks.value]
    // Reorder local array to match new order
    const ordered = ids
      .map((id) => tasks.value.find((t) => t.id === id))
      .filter((t): t is Task => !!t)
    const rest = tasks.value.filter((t) => !ids.includes(t.id))
    tasks.value = [...ordered, ...rest]

    try {
      await tasksApi.reorder(ids)
    } catch (e) {
      tasks.value = prev
      throw e
    }
  }

  // Subtask actions — mutate the subtasks array inside the parent task
  async function createSubtask(taskId: string, title: string): Promise<Subtask> {
    const subtask = await tasksApi.subtasks.create(taskId, title)
    const task = tasks.value.find((t) => t.id === taskId)
    if (task) {
      task.subtasks = [...task.subtasks, subtask]
      task.subtasks_count++
    }
    return subtask
  }

  async function toggleSubtask(taskId: string, subtaskId: string): Promise<void> {
    const task = tasks.value.find((t) => t.id === taskId)
    if (!task) return

    const sub = task.subtasks.find((s) => s.id === subtaskId)
    if (!sub) return

    const prevCompleted = sub.is_completed
    sub.is_completed = !sub.is_completed
    task.completed_subtasks_count += sub.is_completed ? 1 : -1

    try {
      await tasksApi.subtasks.update(taskId, subtaskId, { is_completed: sub.is_completed })
    } catch (e: unknown) {
      sub.is_completed = prevCompleted
      task.completed_subtasks_count += sub.is_completed ? 1 : -1
      error.value = 'Erro ao atualizar subtarefa'
      throw e
    }
  }

  async function deleteSubtask(taskId: string, subtaskId: string): Promise<void> {
    const task = tasks.value.find((t) => t.id === taskId)
    if (!task) return

    const sub = task.subtasks.find((s) => s.id === subtaskId)
    const prevSubtasks = [...task.subtasks]
    const wasCompleted = sub?.is_completed ?? false

    task.subtasks = task.subtasks.filter((s) => s.id !== subtaskId)
    task.subtasks_count--
    if (wasCompleted) task.completed_subtasks_count--

    try {
      await tasksApi.subtasks.delete(taskId, subtaskId)
    } catch (e: unknown) {
      task.subtasks = prevSubtasks
      task.subtasks_count++
      if (wasCompleted) task.completed_subtasks_count++
      error.value = 'Erro ao excluir subtarefa'
      throw e
    }
  }

  return {
    tasks,
    loading,
    error,
    total,
    pendingTasks,
    overdueTasks,
    tasksByDate,
    todayProgress,
    tasksByPeriod,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
    optimisticUpdate,
    completeTask,
    reopenTask,
    toggleComplete,
    changeStatus,
    clearList,
    renameList,
    archiveTask,
    reorderTasks,
    createSubtask,
    toggleSubtask,
    deleteSubtask,
  }
})
