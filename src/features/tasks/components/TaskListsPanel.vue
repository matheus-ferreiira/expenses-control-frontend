<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { FolderOpen, Inbox, Layers, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { ConfirmDialog } from '@/components/shared'
import { useToast } from '@/composables/useToast'
import { useTaskListStore } from '@/stores/taskLists'
import { useTaskStore } from '@/stores/tasks'
import type { TaskList } from '@/types/tasks'
import { firstApiError } from '@/utils/apiError'
import { NO_LIST, isTaskOpen, tasksInList, type TaskListFilter } from '../utils/taskHelpers'

/**
 * As listas, com quantas tarefas em aberto cada uma tem: tocar filtra a tela. Também cria, renomeia e
 * exclui. Fica num card no desktop e num bottom sheet no celular.
 */
defineProps<{ modelValue: TaskListFilter }>()
const emit = defineEmits<{ 'update:modelValue': [value: TaskListFilter] }>()

const store = useTaskStore()
const listStore = useTaskListStore()
const toast = useToast()

const open = computed(() => store.tasks.filter(isTaskOpen))
const count = (filter: TaskListFilter) => tasksInList(open.value, filter).length

const rows = computed(() => [
  { id: null as TaskListFilter, name: 'Todas as tarefas', icon: Layers, list: null as TaskList | null },
  ...listStore.lists.map((list) => ({ id: list.id, name: list.name, icon: FolderOpen, list })),
  ...(listStore.lists.length ? [{ id: NO_LIST, name: 'Sem lista', icon: Inbox, list: null }] : []),
])

// ── Nova lista / renomear: o mesmo campo, no lugar da linha ──────────────────
const editing = ref<'new' | string | null>(null)
const name = ref('')
const input = ref<HTMLInputElement | null>(null)
const saving = ref(false)

async function edit(list: TaskList | null) {
  editing.value = list?.id ?? 'new'
  name.value = list?.name ?? ''
  // O menu devolve o foco ao botão ao fechar; espera para não perder o campo
  await nextTick()
  setTimeout(() => input.value?.focus(), list ? 80 : 0)
}

async function save() {
  const id = editing.value
  const value = name.value.trim()
  if (!id || saving.value) return
  const current = listStore.lists.find((l) => l.id === id)
  if (!value || value === current?.name) {
    editing.value = null
    return
  }
  saving.value = true
  try {
    if (id === 'new') {
      const list = await listStore.createList({ name: value })
      emit('update:modelValue', list.id)
    } else {
      await listStore.updateList(id, { name: value })
      store.renameList(id, value)
    }
    editing.value = null
  } catch (e) {
    toast.error(firstApiError(e) ?? 'Não deu para salvar a lista')
  } finally {
    saving.value = false
  }
}

// ── Excluir ──────────────────────────────────────────────────────────────────
const toDelete = ref<TaskList | null>(null)
const confirmOpen = ref(false)
const deleting = ref(false)

function askDelete(list: TaskList) {
  toDelete.value = list
  confirmOpen.value = true
}

async function remove() {
  const list = toDelete.value
  if (!list) return
  deleting.value = true
  try {
    await listStore.deleteList(list.id)
    store.clearList(list.id)
    toast.success('Lista excluída')
    confirmOpen.value = false
  } catch {
    toast.error('Não deu para excluir a lista')
  } finally {
    deleting.value = false
  }
}

const inputClass =
  'flex-1 min-w-0 h-9 rounded-lg bg-muted px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary'
</script>

<template>
  <ul class="divide-y divide-border">
    <li v-for="row in rows" :key="row.id ?? 'all'" class="flex items-center">
      <form v-if="row.list && editing === row.id" class="flex-1 flex items-center gap-2 px-4 py-1.5" @submit.prevent="save">
        <input
          :ref="(el) => (input = el as HTMLInputElement | null)"
          v-model="name"
          type="text"
          maxlength="100"
          :aria-label="`Novo nome de ${row.name}`"
          :class="inputClass"
          @blur="save"
          @keydown.escape.stop.prevent="editing = null"
        />
        <Loader2 v-if="saving" :size="14" class="animate-spin text-muted-foreground" aria-hidden="true" />
      </form>

      <template v-else>
        <button
          type="button"
          :aria-pressed="modelValue === row.id"
          class="min-w-0 flex-1 flex items-center gap-3 pl-4 pr-2 h-11 text-left hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          :class="modelValue === row.id ? 'text-primary' : 'text-foreground'"
          @click="emit('update:modelValue', row.id)"
        >
          <component
            :is="row.icon"
            :size="15"
            class="shrink-0"
            :class="modelValue !== row.id && 'text-muted-foreground'"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1 truncate text-[14px] font-medium">{{ row.name }}</span>
          <span class="shrink-0 text-[12px] tabular-nums text-muted-foreground">{{ count(row.id) || '' }}</span>
        </button>

        <DropdownMenu v-if="row.list">
          <DropdownMenuTrigger as-child>
            <button
              type="button"
              :aria-label="`Opções da lista ${row.name}`"
              class="size-10 mr-1 shrink-0 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <MoreHorizontal :size="15" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-36">
            <DropdownMenuItem @click="edit(row.list)">
              <Pencil :size="12" class="mr-2" aria-hidden="true" />
              Renomear
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem class="text-destructive focus:text-destructive" @click="askDelete(row.list)">
              <Trash2 :size="12" class="mr-2" aria-hidden="true" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span v-else class="w-11 shrink-0" aria-hidden="true" />
      </template>
    </li>

    <li>
      <form v-if="editing === 'new'" class="flex items-center gap-2 px-4 py-1.5" @submit.prevent="save">
        <input
          ref="input"
          v-model="name"
          type="text"
          maxlength="100"
          aria-label="Nome da nova lista"
          placeholder="Casa, Trabalho, Compras…"
          :class="inputClass"
          @blur="save"
          @keydown.escape.stop.prevent="editing = null"
        />
        <Loader2 v-if="saving" :size="14" class="animate-spin text-muted-foreground" aria-hidden="true" />
      </form>
      <button
        v-else
        type="button"
        class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-[12px] font-medium text-primary hover:bg-muted/50 transition-colors"
        @click="edit(null)"
      >
        <Plus :size="14" aria-hidden="true" />
        Nova lista
      </button>
    </li>
  </ul>

  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="`Excluir a lista “${toDelete?.name ?? ''}”?`"
    description="As tarefas dela continuam, sem lista."
    confirm-label="Excluir"
    variant="destructive"
    :loading="deleting"
    @confirm="remove"
  />
</template>
