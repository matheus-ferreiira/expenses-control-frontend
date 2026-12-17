<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Loader2 } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@ui/sheet'
import { useToast } from '@/composables/useToast'
import { useTaskStore } from '@/stores/tasks'
import type { TaskFields } from '@/types/tasks'
import { firstApiError } from '../utils/taskHelpers'
import TaskFieldsCard from './TaskFieldsCard.vue'

/** Criar tarefa. Já vem com a data e a lista do que está na tela (aba Hoje, lista filtrada). */
const props = defineProps<{
  open: boolean
  defaultDate?: string | null
  defaultListId?: string | null
}>()
const emit = defineEmits<{ 'update:open': [boolean] }>()

const store = useTaskStore()
const toast = useToast()

const titleInput = ref<HTMLInputElement | null>(null)
const title = ref('')
const description = ref('')
const fields = ref<TaskFields>(emptyFields())
const submitting = ref(false)

function emptyFields(): TaskFields {
  return {
    due_date: props.defaultDate ?? null,
    due_time: null,
    recurrence_type: 'none',
    recurrence_config: null,
    task_list_id: props.defaultListId ?? null,
    priority: 'normal',
    estimated_minutes: null,
  }
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    title.value = ''
    description.value = ''
    fields.value = emptyFields()
  },
)

const canSave = computed(() => !!title.value.trim() && !submitting.value)

async function submit() {
  if (!canSave.value) return
  submitting.value = true
  try {
    await store.createTask({
      title: title.value.trim(),
      description: description.value.trim() || null,
      ...fields.value,
    })
    toast.success('Tarefa criada')
    emit('update:open', false)
  } catch (e) {
    toast.error(firstApiError(e) ?? 'Não deu para criar a tarefa')
  } finally {
    submitting.value = false
  }
}

/** No celular o teclado cobriria metade do formulário: o foco só vai ao título com mouse e teclado */
function onOpenAutoFocus(e: Event) {
  if (!window.matchMedia('(pointer: fine)').matches) return
  e.preventDefault()
  titleInput.value?.focus()
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent
      side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-w-lg mx-auto max-h-[92dvh] flex flex-col [&>button]:hidden"
      @open-auto-focus="onOpenAutoFocus"
    >
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border shrink-0" />

      <div class="flex items-center gap-2 px-4 pt-3 pb-4 border-b border-border shrink-0">
        <button
          type="button"
          aria-label="Fechar"
          class="p-1.5 rounded-lg hover:bg-card text-muted-foreground transition-colors"
          @click="emit('update:open', false)"
        >
          <ArrowLeft :size="18" aria-hidden="true" />
        </button>
        <SheetTitle class="flex-1 text-[15px] font-semibold leading-none">Nova tarefa</SheetTitle>
        <SheetDescription class="sr-only">Título, data, repetição e lista da tarefa</SheetDescription>
      </div>

      <form id="task-form" class="flex-1 overflow-y-auto px-4 py-5 space-y-5" @submit.prevent="submit">
        <div>
          <label for="task-title" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Título
          </label>
          <input
            id="task-title"
            ref="titleInput"
            v-model="title"
            type="text"
            maxlength="500"
            autocomplete="off"
            placeholder="O que precisa ser feito?"
            class="w-full h-11 rounded-lg bg-card px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <TaskFieldsCard :fields="fields" @change="fields = { ...fields, ...$event }" />

        <div>
          <label for="task-description" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Anotações
          </label>
          <textarea
            id="task-description"
            v-model="description"
            rows="3"
            placeholder="Opcional"
            class="w-full rounded-lg bg-card px-3 py-2.5 text-[14px] leading-relaxed text-foreground resize-none outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </form>

      <div class="px-4 pt-3 pb-8 border-t border-border shrink-0 flex gap-2">
        <button
          type="button"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium bg-muted text-foreground"
          :disabled="submitting"
          @click="emit('update:open', false)"
        >
          Cancelar
        </button>
        <button
          type="submit"
          form="task-form"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium flex items-center justify-center gap-2 bg-primary text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="!canSave"
        >
          <Loader2 v-if="submitting" :size="16" class="animate-spin" aria-hidden="true" />
          Criar tarefa
        </button>
      </div>
    </SheetContent>
  </Sheet>
</template>
