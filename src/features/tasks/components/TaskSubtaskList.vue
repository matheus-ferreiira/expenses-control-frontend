<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Plus, X } from 'lucide-vue-next'
import DashboardTick from '@/features/dashboard/components/DashboardTick.vue'
import type { Subtask } from '@/types/tasks'

const props = defineProps<{ subtasks: Subtask[] }>()

const emit = defineEmits<{
  toggle: [subtaskId: string]
  delete: [subtaskId: string]
  create: [title: string]
}>()

const done = computed(() => props.subtasks.filter((s) => s.is_completed).length)

const adding = ref(false)
const newTitle = ref('')
const input = ref<HTMLInputElement | null>(null)

async function startAdding() {
  adding.value = true
  await nextTick()
  input.value?.focus()
}

/** Enter cria e deixa o campo pronto para a próxima; sair do campo cria e fecha */
function submit(keepOpen: boolean) {
  const title = newTitle.value.trim()
  newTitle.value = ''
  if (title) emit('create', title)
  adding.value = keepOpen && !!title
}
</script>

<template>
  <section class="rounded-lg bg-card overflow-hidden">
    <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
      <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Subtarefas</p>
      <span v-if="subtasks.length" class="text-[11px] text-muted-foreground tabular-nums">{{ done }}/{{ subtasks.length }}</span>
    </div>

    <ul class="divide-y divide-border">
      <li v-for="sub in subtasks" :key="sub.id" class="flex items-center gap-3 pl-4 pr-1 py-1.5">
        <DashboardTick
          :done="sub.is_completed"
          :label="`${sub.is_completed ? 'Reabrir' : 'Concluir'} ${sub.title}`"
          @toggle="emit('toggle', sub.id)"
        />
        <span
          class="flex-1 min-w-0 text-[14px] leading-snug break-words"
          :class="sub.is_completed ? 'line-through text-muted-foreground' : 'text-foreground'"
        >{{ sub.title }}</span>
        <button
          type="button"
          :aria-label="`Excluir ${sub.title}`"
          class="size-9 shrink-0 grid place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive transition-colors"
          @click="emit('delete', sub.id)"
        >
          <X :size="14" aria-hidden="true" />
        </button>
      </li>

      <li>
        <div v-if="adding" class="px-4 py-2">
          <input
            ref="input"
            v-model="newTitle"
            type="text"
            maxlength="255"
            aria-label="Nova subtarefa"
            placeholder="O que falta fazer?"
            class="w-full h-10 rounded-lg bg-muted px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
            @keydown.enter.prevent="submit(true)"
            @blur="submit(false)"
          />
        </div>
        <button
          v-else
          type="button"
          class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-[12px] font-medium text-primary hover:bg-muted/50 transition-colors"
          @click="startAdding"
        >
          <Plus :size="14" aria-hidden="true" />
          Adicionar subtarefa
        </button>
      </li>
    </ul>
  </section>
</template>
