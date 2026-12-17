<script setup lang="ts">
import { computed } from 'vue'
import { Repeat } from 'lucide-vue-next'
import DashboardTick from '@/features/dashboard/components/DashboardTick.vue'
import { toISODate } from '@/utils/date'
import type { Task } from '@/types/tasks'
import { dayLabel, isTaskOverdue, isTaskRecurring } from '../utils/taskHelpers'

/** Linha da tarefa, no mesmo formato da Hoje: bolinha, título, detalhe e quando. Tocar abre o detalhe. */
const props = defineProps<{
  task: Task
  busy?: boolean
  /** O grupo já diz o dia ("Hoje", "Amanhã"): mostra só o horário */
  hideDay?: boolean
  /** Já filtrado por uma lista: o nome dela seria repetido em todas as linhas */
  hideList?: boolean
}>()

const emit = defineEmits<{
  toggle: [id: string]
  open: [task: Task]
}>()

const done = computed(() => props.task.status === 'completed')

const urgency = computed(() => {
  if (done.value) return null
  if (props.task.priority === 'urgent') return { text: 'Urgente', tone: 'text-destructive' }
  return props.task.priority === 'high' ? { text: 'Alta', tone: 'text-warning' } : null
})

const details = computed(() => {
  const { task } = props
  const parts: string[] = []
  if (task.task_list && !props.hideList) parts.push(task.task_list.name)
  if (task.subtasks_count > 0) parts.push(`${task.completed_subtasks_count}/${task.subtasks_count} subtarefas`)
  if (!parts.length && task.description) parts.push(task.description)
  return parts.join(' · ')
})

const when = computed(() => {
  const { task } = props
  if (done.value) return task.completed_at ? dayLabel(toISODate(new Date(task.completed_at))) : ''
  const parts: string[] = []
  if (task.due_date && !props.hideDay) parts.push(dayLabel(task.due_date))
  if (task.due_time) parts.push(task.due_time.slice(0, 5))
  return parts.join(', ')
})
</script>

<template>
  <li class="flex items-center gap-3 px-4 py-2.5">
    <DashboardTick
      :done="done"
      :busy="busy"
      :label="`${done ? 'Reabrir' : 'Concluir'} ${task.title}`"
      @toggle="emit('toggle', task.id)"
    />

    <button
      type="button"
      class="min-w-0 flex-1 flex items-center gap-3 text-left rounded-md hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      @click="emit('open', task)"
    >
      <span class="min-w-0 flex-1">
        <span
          class="block truncate text-[14px] font-medium"
          :class="done ? 'line-through text-muted-foreground' : 'text-foreground'"
        >{{ task.title }}</span>
        <span v-if="urgency || details" class="flex items-center gap-1 text-[12px] text-muted-foreground">
          <span v-if="urgency" class="shrink-0 font-medium" :class="urgency.tone">{{ urgency.text }}</span>
          <span v-if="urgency && details" aria-hidden="true">·</span>
          <span class="truncate">{{ details }}</span>
        </span>
      </span>

      <span
        v-if="when || isTaskRecurring(task)"
        class="shrink-0 inline-flex items-center gap-1.5 text-[12px] tabular-nums"
        :class="isTaskOverdue(task) ? 'text-destructive' : 'text-muted-foreground'"
      >
        <Repeat v-if="isTaskRecurring(task)" :size="11" class="text-muted-foreground" aria-label="Repete" />
        {{ when }}
      </span>
    </button>
  </li>
</template>
