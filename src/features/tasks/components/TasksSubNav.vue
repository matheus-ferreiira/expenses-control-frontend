<script setup lang="ts">
import { computed } from 'vue'
import type { Task } from '@/types/tasks'
import { isTaskOpen, tasksInView, type TaskViewId } from '../utils/taskHelpers'

/** Abas da tela. O número é o que falta fazer em cada uma, já com o filtro de lista. */
const props = defineProps<{
  modelValue: TaskViewId
  tasks: Task[]
}>()

const emit = defineEmits<{ 'update:modelValue': [view: TaskViewId] }>()

const VIEWS: { id: TaskViewId; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'today', label: 'Hoje' },
  { id: 'upcoming', label: 'Próximas' },
  { id: 'overdue', label: 'Atrasadas' },
  { id: 'completed', label: 'Concluídas' },
]

const tabs = computed(() =>
  VIEWS.map((view) => ({ ...view, count: tasksInView(props.tasks, view.id).filter(isTaskOpen).length })),
)

function tabClass(tab: { id: TaskViewId; count: number }): string {
  if (props.modelValue === tab.id) return 'bg-primary text-primary-foreground'
  if (tab.id === 'overdue' && tab.count > 0) return 'bg-muted text-destructive'
  return 'bg-muted text-muted-foreground hover:text-foreground'
}
</script>

<template>
  <div class="-mx-4 px-4 md:-mx-6 md:px-6 lg:-mx-4 lg:px-4 mb-3 overflow-x-auto scrollbar-none scroll-fade-x">
    <div class="flex items-center gap-1.5 w-max py-0.5" role="group" aria-label="Mostrar">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        :aria-pressed="modelValue === tab.id"
        class="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors shrink-0"
        :class="tabClass(tab)"
        @click="emit('update:modelValue', tab.id)"
      >
        {{ tab.label }}
        <span v-if="tab.count > 0" class="text-[11px] tabular-nums font-semibold">{{ tab.count }}</span>
      </button>
    </div>
  </div>
</template>
