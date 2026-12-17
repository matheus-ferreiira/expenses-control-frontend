<script setup lang="ts">
import type { Component } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { Repeat } from 'lucide-vue-next'
import DashboardCardHeader from './DashboardCardHeader.vue'
import DashboardTick from './DashboardTick.vue'
import { ROUTES } from '@/constants/routes'
import { overdueLabel } from '../utils/labels'
import type { DashboardTask } from '@/types/dashboard'

/**
 * A list of Hoje's tasks with quick actions: tick to complete (or reopen) and "Amanhã" to move an open
 * task to tomorrow. Used for "Atrasadas" and "Sem horário".
 */
const props = defineProps<{
  title: string
  icon: Component
  tasks: DashboardTask[]
  /** Small text in the header, e.g. "2/5" */
  count?: string | null
  /** Y-m-d, to describe how late an overdue task is */
  today: string
  overdue?: boolean
  /** Tasks beyond the list ("Ver todas") */
  hiddenCount?: number
  busyIds: Set<string>
}>()

const emit = defineEmits<{
  toggle: [task: DashboardTask]
  tomorrow: [task: DashboardTask]
}>()

const router = useRouter()

const PRIORITY_LABEL: Partial<Record<NonNullable<DashboardTask['priority']>, string>> = {
  urgent: 'Urgente',
  high: 'Alta',
}

function detail(task: DashboardTask): string {
  if (props.overdue) return overdueLabel(task.due_date, props.today, task.due_time)
  const priority = task.priority && !task.is_done ? PRIORITY_LABEL[task.priority] : undefined
  return priority ?? (task.is_recurring ? 'Repete' : '')
}
</script>

<template>
  <div class="bg-card rounded-lg overflow-hidden">
    <DashboardCardHeader :title="title" :icon="icon" :count="count" />

    <ul class="divide-y divide-border">
      <li v-for="task in tasks" :key="task.id" class="flex items-center gap-3 px-4 py-2.5">
        <DashboardTick
          :done="task.is_done"
          :busy="busyIds.has(task.id)"
          :label="task.is_done ? `Reabrir ${task.title}` : `Concluir ${task.title}`"
          @toggle="emit('toggle', task)"
        />

        <RouterLink
          :to="{ name: ROUTES.TASKS, query: { task: task.id } }"
          class="min-w-0 flex-1 hover:opacity-80 transition-opacity"
        >
          <p
            class="text-[14px] font-medium truncate"
            :class="task.is_done ? 'line-through text-muted-foreground' : 'text-foreground'"
          >
            {{ task.title }}
          </p>
          <p
            v-if="detail(task)"
            class="flex items-center gap-1 text-[12px] truncate"
            :class="overdue ? 'text-destructive' : task.priority === 'urgent' ? 'text-destructive' : 'text-muted-foreground'"
          >
            <Repeat v-if="task.is_recurring" :size="11" class="shrink-0 text-muted-foreground" aria-label="Repete" />
            <span class="truncate">{{ detail(task) }}</span>
          </p>
        </RouterLink>

        <button
          v-if="!task.is_done"
          type="button"
          class="shrink-0 h-8 px-3 rounded-lg bg-muted text-[12px] font-medium text-foreground hover:brightness-125 transition disabled:opacity-40"
          :disabled="busyIds.has(task.id)"
          :aria-label="`Passar ${task.title} para amanhã`"
          @click="emit('tomorrow', task)"
        >
          Amanhã
        </button>
      </li>
    </ul>

    <button
      v-if="hiddenCount && hiddenCount > 0"
      type="button"
      class="w-full py-2.5 text-[12px] font-medium text-primary hover:bg-muted/50 transition-colors border-t border-border"
      @click="router.push({ name: ROUTES.TASKS, query: { view: overdue ? 'overdue' : 'today' } })"
    >
      Ver todas ({{ tasks.length + hiddenCount }})
    </button>
  </div>
</template>
