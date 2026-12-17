<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, CalendarDays, CheckCircle2, Repeat, RotateCcw, Trash2 } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@ui/sheet'
import { ChoiceSheet, ConfirmDialog } from '@/components/shared'
import { useToast } from '@/composables/useToast'
import { useTaskStore } from '@/stores/tasks'
import { formatDate, formatDateTime } from '@/utils/date'
import type { Task, TaskDeleteScope, UpdateTaskPayload } from '@/types/tasks'
import { firstApiError, isTaskRecurring, type TaskFieldId } from '../utils/taskHelpers'
import TaskFieldsCard from './TaskFieldsCard.vue'
import TaskRecurrenceHistory from './TaskRecurrenceHistory.vue'
import TaskSubtaskList from './TaskSubtaskList.vue'

/** Detalhe da tarefa: tudo se edita aqui e cada mudança já é salva. */
const props = defineProps<{
  open: boolean
  task: Task | null
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  toggle: [id: string]
}>()

const store = useTaskStore()
const toast = useToast()

const isCompleted = computed(() => props.task?.status === 'completed')
const recurring = computed(() => !!props.task && isTaskRecurring(props.task))

async function save(patch: UpdateTaskPayload) {
  if (!props.task) return
  try {
    await store.optimisticUpdate(props.task.id, patch)
  } catch (e) {
    toast.error(firstApiError(e) ?? 'Não deu para salvar')
  }
}

// ── Título e anotações: tocar no texto edita, sair do campo salva ────────────
const editing = ref<'title' | 'description' | null>(null)
const draft = ref('')
const draftInput = ref<HTMLTextAreaElement | null>(null)

async function edit(field: 'title' | 'description') {
  draft.value = props.task?.[field] ?? ''
  editing.value = field
  await nextTick()
  draftInput.value?.focus()
  draftInput.value?.setSelectionRange(draft.value.length, draft.value.length)
}

function commit() {
  const field = editing.value
  editing.value = null
  if (!field || !props.task) return
  const text = draft.value.trim()
  if (text === (props.task[field] ?? '') || (field === 'title' && !text)) return
  void save(field === 'title' ? { title: text } : { description: text || null })
}

/** Esc cancela o texto em edição antes de fechar o sheet */
function onEscape(e: KeyboardEvent) {
  if (!editing.value) return
  e.preventDefault()
  editing.value = null
}

const openField = ref<TaskFieldId | null>(null)

watch([() => props.open, () => props.task?.id], () => {
  editing.value = null
  openField.value = null
})

// ── Concluir e excluir ───────────────────────────────────────────────────────
function toggleDone() {
  if (!props.task) return
  if (!isCompleted.value) emit('update:open', false)
  emit('toggle', props.task.id)
}

const confirmOpen = ref(false)
const scopeOpen = ref(false)
const deleting = ref(false)

const deleteOptions = computed(() => [
  {
    id: 'occurrence' as const,
    icon: CalendarDays,
    label: 'Só esta',
    detail: props.task?.due_date
      ? `Exclui a de ${formatDate(props.task.due_date, { weekday: 'long', day: 'numeric', month: 'long' })}. A rotina continua.`
      : 'Exclui esta. A rotina continua.',
  },
  {
    id: 'series' as const,
    icon: Repeat,
    label: 'Toda a rotina',
    detail: 'Para de repetir e exclui o que está em aberto. As concluídas ficam.',
  },
])

async function remove(scope: TaskDeleteScope) {
  if (!props.task) return
  deleting.value = true
  try {
    await store.deleteTask(props.task.id, scope)
    toast.success(scope === 'series' ? 'Rotina encerrada' : 'Tarefa excluída')
    emit('update:open', false)
  } catch {
    toast.error('Não deu para excluir a tarefa')
  } finally {
    deleting.value = false
    confirmOpen.value = false
    scopeOpen.value = false
  }
}

// ── Subtarefas ───────────────────────────────────────────────────────────────
async function subtask(action: (taskId: string) => Promise<unknown>, failure: string) {
  if (!props.task) return
  try {
    await action(props.task.id)
  } catch {
    toast.error(failure)
  }
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent
      side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-w-lg mx-auto max-h-[92dvh] flex flex-col focus:outline-none [&>button]:hidden"
      @open-auto-focus.prevent
      @escape-key-down="onEscape"
    >
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border shrink-0" />

      <template v-if="task">
        <div class="flex items-center gap-2 px-4 pt-3 pb-4 border-b border-border shrink-0">
          <button
            type="button"
            aria-label="Fechar"
            class="p-1.5 rounded-lg hover:bg-card text-muted-foreground transition-colors"
            @click="emit('update:open', false)"
          >
            <ArrowLeft :size="18" aria-hidden="true" />
          </button>
          <SheetTitle class="flex-1 text-[15px] font-semibold leading-none">Tarefa</SheetTitle>
          <SheetDescription class="sr-only">Toque num campo para mudar. Cada mudança já é salva.</SheetDescription>
          <button
            type="button"
            aria-label="Excluir tarefa"
            class="size-9 grid place-items-center rounded-lg hover:bg-card text-destructive transition-colors"
            @click="recurring ? (scopeOpen = true) : (confirmOpen = true)"
          >
            <Trash2 :size="16" aria-hidden="true" />
          </button>
        </div>

        <div class="flex-1 overflow-y-auto px-4 py-5 space-y-5">
          <div class="space-y-2">
            <textarea
              v-if="editing === 'title'"
              ref="draftInput"
              v-model="draft"
              rows="2"
              maxlength="500"
              aria-label="Título"
              class="w-full rounded-lg bg-card px-3 py-2 text-[18px] font-semibold leading-snug text-foreground resize-none outline-none focus-visible:ring-2 focus-visible:ring-primary"
              @blur="commit"
              @keydown.enter.prevent="commit"
            />
            <button
              v-else
              type="button"
              class="w-full text-left text-[18px] font-semibold leading-snug break-words hover:opacity-80 transition-opacity"
              :class="isCompleted ? 'line-through text-muted-foreground' : 'text-foreground'"
              :aria-label="`Editar título: ${task.title}`"
              @click="edit('title')"
            >{{ task.title }}</button>

            <p v-if="isCompleted && task.completed_at" class="text-[12px] text-success">
              Concluída em {{ formatDateTime(task.completed_at) }}
            </p>

            <textarea
              v-if="editing === 'description'"
              ref="draftInput"
              v-model="draft"
              rows="4"
              aria-label="Anotações"
              placeholder="Anotações"
              class="w-full rounded-lg bg-card px-3 py-2.5 text-[14px] leading-relaxed text-foreground resize-none outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
              @blur="commit"
            />
            <button
              v-else
              type="button"
              class="w-full text-left text-[14px] leading-relaxed text-muted-foreground whitespace-pre-line break-words hover:text-foreground transition-colors"
              :aria-label="task.description ? 'Editar anotações' : undefined"
              @click="edit('description')"
            >{{ task.description || 'Adicionar anotações' }}</button>
          </div>

          <TaskFieldsCard
            v-model:open-field="openField"
            :fields="task"
            autosave
            :done="isCompleted"
            @change="save"
          />

          <TaskSubtaskList
            :subtasks="task.subtasks"
            @toggle="(id) => subtask((t) => store.toggleSubtask(t, id), 'Não deu para atualizar a subtarefa')"
            @delete="(id) => subtask((t) => store.deleteSubtask(t, id), 'Não deu para excluir a subtarefa')"
            @create="(title) => subtask((t) => store.createSubtask(t, title), 'Não deu para criar a subtarefa')"
          />

          <TaskRecurrenceHistory v-if="recurring" :key="`${task.id}-${task.status}`" :task-id="task.id" />
        </div>

        <div class="px-4 pt-3 pb-8 border-t border-border shrink-0">
          <button
            type="button"
            class="w-full h-11 rounded-lg text-[14px] font-medium flex items-center justify-center gap-2"
            :class="isCompleted ? 'bg-muted text-foreground' : 'bg-primary text-primary-foreground'"
            @click="toggleDone"
          >
            <component :is="isCompleted ? RotateCcw : CheckCircle2" :size="16" aria-hidden="true" />
            {{ isCompleted ? 'Reabrir tarefa' : 'Concluir tarefa' }}
          </button>
        </div>
      </template>
    </SheetContent>
  </Sheet>

  <ChoiceSheet
    v-model:open="scopeOpen"
    title="O que você quer excluir?"
    description="Esta tarefa se repete."
    :options="deleteOptions"
    destructive
    :busy="deleting"
    @choose="remove"
  />

  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="`Excluir “${task?.title ?? ''}”?`"
    description="A tarefa sai da lista e não dá para desfazer."
    confirm-label="Excluir"
    variant="destructive"
    :loading="deleting"
    @confirm="remove('occurrence')"
  />
</template>
