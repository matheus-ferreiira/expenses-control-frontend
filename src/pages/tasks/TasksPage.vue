<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle, ChevronDown, FolderOpen, Inbox, Plus } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@ui/sheet'
import { Skeleton } from '@ui/skeleton'
import { AppPageContainer, PageHeader } from '@/components/shared'
import { useToast } from '@/composables/useToast'
import TaskCreateSheet from '@/features/tasks/components/TaskCreateSheet.vue'
import TaskDaySummaryCard from '@/features/tasks/components/TaskDaySummaryCard.vue'
import TaskDetailSheet from '@/features/tasks/components/TaskDetailSheet.vue'
import TaskItem from '@/features/tasks/components/TaskItem.vue'
import TaskListsPanel from '@/features/tasks/components/TaskListsPanel.vue'
import TasksSubNav from '@/features/tasks/components/TasksSubNav.vue'
import {
  NO_LIST,
  TASK_VIEWS,
  groupTasks,
  isTaskOpen,
  tasksInList,
  tasksInView,
  type TaskListFilter,
  type TaskViewId,
} from '@/features/tasks/utils/taskHelpers'
import { tasksApi } from '@/services/api/tasks'
import { useTaskListStore } from '@/stores/taskLists'
import { COMPLETED_LIMIT, useTaskStore } from '@/stores/tasks'
import type { Task } from '@/types/tasks'
import { today } from '@/utils/date'

const store = useTaskStore()
const listStore = useTaskListStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()

// ── Aba e lista: a URL manda; a última aba usada fica guardada ───────────────
const VIEW_KEY = 'tasks:selectedView'
const isView = (value: unknown): value is TaskViewId => TASK_VIEWS.includes(value as TaskViewId)

const view = computed<TaskViewId>(() => {
  if (isView(route.query.view)) return route.query.view
  const saved = localStorage.getItem(VIEW_KEY)
  return isView(saved) ? saved : 'all'
})
watch(view, (value) => localStorage.setItem(VIEW_KEY, value), { immediate: true })

/** Lista que não existe mais (link antigo, excluída) não esconde nada */
const listFilter = computed<TaskListFilter>(() => {
  const id = route.query.list
  if (id === NO_LIST) return NO_LIST
  return typeof id === 'string' && listStore.lists.some((l) => l.id === id) ? id : null
})
const listName = computed(() => {
  if (listFilter.value === NO_LIST) return 'Sem lista'
  return listStore.lists.find((l) => l.id === listFilter.value)?.name ?? 'Todas as listas'
})

function selectView(value: TaskViewId) {
  void router.replace({ query: { ...route.query, view: value } })
}

const listsOpen = ref(false)
function selectList(value: TaskListFilter) {
  listsOpen.value = false
  void router.replace({ query: { ...route.query, view: view.value, list: value ?? undefined } })
}

// ── O que está na tela ───────────────────────────────────────────────────────
const listed = computed(() => tasksInList(store.tasks, listFilter.value))
const groups = computed(() => groupTasks(tasksInView(listed.value, view.value), view.value))
const openCount = computed(() => store.tasks.filter(isTaskOpen).length)
const overdueCount = computed(() => store.overdueTasks.length)
/** Só as concluídas mais recentes são carregadas */
const completedCut = computed(
  () => view.value === 'completed' && store.tasks.filter((t) => t.status === 'completed').length >= COMPLETED_LIMIT,
)

const subtitle = computed(() => {
  const n = openCount.value
  const pending = n === 0 ? 'Nada pendente' : `${n} pendente${n === 1 ? '' : 's'}`
  return overdueCount.value > 0
    ? `${pending}, ${overdueCount.value} atrasada${overdueCount.value === 1 ? '' : 's'}`
    : pending
})

const empty = computed(() => {
  const where = listFilter.value === null ? '' : ' nesta lista'
  switch (view.value) {
    case 'today':
      return { title: `Nada para hoje${where}`, text: 'O que tiver a data de hoje aparece aqui.' }
    case 'upcoming':
      return { title: `Nada marcado para os próximos dias${where}`, text: 'Tarefas com data a partir de amanhã aparecem aqui.' }
    case 'overdue':
      return { title: `Nada atrasado${where}`, text: 'Tudo em dia.' }
    case 'completed':
      return { title: `Nenhuma tarefa concluída${where}`, text: 'As que você concluir ficam aqui.' }
    default:
      return { title: `Nenhuma tarefa pendente${where}`, text: 'Crie uma tarefa para não depender da memória.' }
  }
})

// ── Carregar ─────────────────────────────────────────────────────────────────
// Com tarefas já na tela (voltando de outra página), atualiza sem piscar
const loading = computed(() => store.loading && store.tasks.length === 0)
const failed = ref(false)

async function load() {
  failed.value = false
  try {
    await store.fetchTasks()
  } catch {
    failed.value = store.tasks.length === 0
    if (!failed.value) toast.error('Não deu para atualizar as tarefas')
  }
}

// ── Detalhe e criação ────────────────────────────────────────────────────────
const createOpen = ref(false)
const detailOpen = ref(false)
const selectedTask = ref<Task | null>(null)

function openDetail(task: Task) {
  selectedTask.value = task
  detailOpen.value = true
}

// O detalhe acompanha o store; se a tarefa saiu dele (excluída), mantém a última até o sheet fechar
watch(
  () => store.tasks.find((t) => t.id === selectedTask.value?.id),
  (task) => {
    if (task) selectedTask.value = task
  },
)

/** Links para uma tarefa: /tasks?task=<id> (Hoje e lembretes; com a tela aberta, pelo watch abaixo) */
async function openLinkedTask() {
  const id = route.query.task
  if (typeof id !== 'string') return
  const query = { ...route.query }
  delete query.task
  void router.replace({ query })

  let task = store.tasks.find((t) => t.id === id)
  if (!task) {
    // Concluída há muito tempo não vem no carregamento
    task = await tasksApi.get(id).catch(() => undefined)
    if (task) store.tasks.push(task)
  }
  if (task) openDetail(store.tasks.find((t) => t.id === id) ?? task)
  else if (!failed.value) toast.info('Essa tarefa não existe mais')
}

watch(
  () => route.query.task,
  (id) => {
    if (typeof id === 'string') void openLinkedTask()
  },
)

const busy = ref(new Set<string>())

async function whileBusy(id: string, action: () => Promise<unknown>) {
  if (busy.value.has(id)) return
  busy.value.add(id)
  try {
    await action()
  } catch {
    toast.error('Não deu para atualizar a tarefa')
  } finally {
    busy.value.delete(id)
  }
}

function toggleTask(id: string) {
  const openSubtasks = (store.tasks.find((t) => t.id === id)?.subtasks ?? []).filter((s) => !s.is_completed).map((s) => s.id)
  return whileBusy(id, async () => {
    const task = await store.toggleComplete(id)
    if (task.status !== 'completed') return
    // Concluir tira a tarefa da tela: um toque errado precisa ter volta
    toast.success('Tarefa concluída', task.title, {
      label: 'Desfazer',
      onClick: () => void whileBusy(id, () => store.reopenTask(id, openSubtasks)),
    })
  })
}

// ── Teclado: N cria ──────────────────────────────────────────────────────────
function onKeydown(e: KeyboardEvent) {
  if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
  if (document.querySelector('[role="dialog"]')) return
  e.preventDefault()
  createOpen.value = true
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  await Promise.all([load(), listStore.fetchLists().catch(() => {})])
  await openLinkedTask()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <AppPageContainer>
    <PageHeader title="Tarefas" :subtitle="subtitle" compact-mobile>
      <template #actions>
        <button
          type="button"
          class="hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground hover:brightness-110 transition-colors"
          @click="createOpen = true"
        >
          <Plus :size="14" aria-hidden="true" />
          Nova tarefa
        </button>
      </template>
    </PageHeader>

    <!-- Celular: lista à esquerda, criar à direita -->
    <div class="lg:hidden flex items-center justify-between gap-3 mb-3">
      <button
        type="button"
        class="min-w-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[13px] font-medium transition-colors"
        :class="listFilter === null ? 'bg-muted text-foreground' : 'bg-primary/15 text-primary'"
        aria-haspopup="dialog"
        @click="listsOpen = true"
      >
        <FolderOpen :size="14" class="shrink-0" aria-hidden="true" />
        <span class="truncate">{{ listName }}</span>
        <ChevronDown :size="14" class="shrink-0" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground"
        @click="createOpen = true"
      >
        <Plus :size="14" aria-hidden="true" />
        Nova tarefa
      </button>
    </div>

    <div class="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] lg:gap-5 xl:gap-6 lg:items-start">
      <div class="mb-4 lg:mb-0 space-y-3">
        <TaskDaySummaryCard
          :today-total="store.todayProgress.total"
          :today-completed="store.todayProgress.completed"
          :overdue-count="overdueCount"
        />
        <div class="hidden lg:block bg-card rounded-lg overflow-hidden">
          <p class="px-4 py-3 border-b border-border text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Listas
          </p>
          <TaskListsPanel :model-value="listFilter" @update:model-value="selectList" />
        </div>
      </div>

      <div class="min-w-0">
        <TasksSubNav :model-value="view" :tasks="listed" @update:model-value="selectView" />

        <div v-if="loading" class="bg-card rounded-lg divide-y divide-border overflow-hidden" aria-busy="true">
          <div v-for="i in 6" :key="i" class="flex items-center gap-3 px-4 py-3">
            <Skeleton class="size-[18px] rounded-full shrink-0" />
            <Skeleton class="h-3.5" :style="{ width: `${40 + (i % 3) * 15}%` }" />
            <Skeleton class="ml-auto h-3 w-12" />
          </div>
        </div>

        <div v-else-if="failed" class="bg-card rounded-lg p-4 flex items-start gap-3" role="alert">
          <AlertCircle :size="16" class="text-destructive shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p class="text-[14px] font-medium">Não deu para carregar as tarefas</p>
            <button type="button" class="mt-1 h-8 text-[12px] font-medium text-primary" @click="load()">
              Tentar novamente
            </button>
          </div>
        </div>

        <div v-else-if="groups.length === 0" class="bg-card rounded-lg px-6 py-12 flex flex-col items-center text-center">
          <span class="size-12 rounded-2xl bg-muted grid place-items-center">
            <Inbox :size="20" class="text-muted-foreground" aria-hidden="true" />
          </span>
          <p class="mt-3 text-[15px] font-semibold">{{ empty.title }}</p>
          <p class="mt-1 text-[13px] text-muted-foreground">{{ empty.text }}</p>
          <button
            v-if="view !== 'completed' && view !== 'overdue'"
            type="button"
            class="mt-4 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground"
            @click="createOpen = true"
          >
            Nova tarefa
          </button>
        </div>

        <div v-else class="space-y-3">
          <section v-for="group in groups" :key="group.id" class="bg-card rounded-lg overflow-hidden">
            <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
              <h2
                class="text-[11px] font-semibold uppercase tracking-widest"
                :class="group.id === 'overdue' ? 'text-destructive' : 'text-muted-foreground'"
              >{{ group.label }}</h2>
              <span class="text-[11px] text-muted-foreground tabular-nums">{{ group.tasks.length }}</span>
            </div>
            <ul class="divide-y divide-border">
              <TaskItem
                v-for="task in group.tasks"
                :key="task.id"
                :task="task"
                :busy="busy.has(task.id)"
                :hide-day="view === 'today' || group.id === 'today' || group.id === 'tomorrow'"
                :hide-list="listFilter !== null"
                @toggle="toggleTask"
                @open="openDetail"
              />
            </ul>
          </section>
          <p v-if="completedCut" class="px-1 text-[11px] text-muted-foreground">
            Aqui ficam as {{ COMPLETED_LIMIT }} concluídas mais recentes.
          </p>
        </div>
      </div>
    </div>
  </AppPageContainer>

  <Sheet v-model:open="listsOpen">
    <SheetContent side="bottom" class="rounded-t-2xl bg-card p-0 max-w-lg mx-auto max-h-[85dvh] overflow-y-auto focus:outline-none [&>button]:hidden">
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border" />
      <SheetHeader class="text-left px-5 pt-3 pb-3">
        <SheetTitle class="text-[15px]">Listas</SheetTitle>
        <SheetDescription class="text-[12px]">Escolha uma para ver só as tarefas dela.</SheetDescription>
      </SheetHeader>
      <div class="border-t border-border pb-6">
        <TaskListsPanel :model-value="listFilter" @update:model-value="selectList" />
      </div>
    </SheetContent>
  </Sheet>

  <TaskCreateSheet
    v-model:open="createOpen"
    :default-date="view === 'today' ? today() : null"
    :default-list-id="listFilter === NO_LIST ? null : listFilter"
  />
  <TaskDetailSheet v-model:open="detailOpen" :task="selectedTask" @toggle="toggleTask" />
</template>
