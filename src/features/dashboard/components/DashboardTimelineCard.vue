<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { CalendarClock, CalendarDays } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import DashboardCardHeader from './DashboardCardHeader.vue'
import DashboardTick from './DashboardTick.vue'
import { ROUTES } from '@/constants/routes'
import { eventColor } from '@/features/calendar/utils/calendarHelpers'
import type { DashboardAgenda, DashboardAgendaItem } from '@/types/dashboard'

/** "Agenda de hoje": the day's events and tasks with a time, in order. Ticking a task completes it. */
const props = defineProps<{
  items: DashboardAgendaItem[]
  /** What is happening now or comes next (from the backend) */
  next: DashboardAgenda['next'] | null
  busyIds: Set<string>
  loading?: boolean
  /** Link to the calendar (off while the Agenda module is hidden) */
  calendarLink?: boolean
}>()

function isNext(item: DashboardAgendaItem): boolean {
  return props.next !== null && props.next.type === item.type && props.next.id === item.id
}

const emit = defineEmits<{
  toggle: [item: DashboardAgendaItem]
}>()

/** Where an item is edited: a task in Tarefas, an event in the Agenda (unless the module is hidden) */
function editLink(item: DashboardAgendaItem): RouteLocationRaw | null {
  if (item.type === 'task') return { name: ROUTES.TASKS, query: { task: item.id } }
  return props.calendarLink ? { name: ROUTES.CALENDAR, query: { event: item.id } } : null
}

function timeText(item: DashboardAgendaItem): string {
  if (item.all_day) return 'Dia todo'
  return item.time ?? '—'
}

function detail(item: DashboardAgendaItem): string {
  const parts: string[] = []
  if (item.started_before) parts.push(item.end_time ? `Começou antes, até ${item.end_time}` : 'Começou antes')
  else if (item.end_time) parts.push(`Até ${item.end_time}`)
  if (item.location) parts.push(item.location)
  return parts.join(' · ')
}
</script>

<template>
  <div class="bg-card rounded-lg overflow-hidden">
    <DashboardCardHeader
      title="Agenda de hoje"
      :icon="CalendarClock"
      :count="!loading && items.length ? `${items.length} ${items.length === 1 ? 'item' : 'itens'}` : null"
      :to="calendarLink ? ROUTES.CALENDAR : undefined"
    />

    <div v-if="loading" class="divide-y divide-border">
      <div v-for="i in 3" :key="i" class="flex items-center gap-3 px-4 py-2.5">
        <Skeleton class="h-3 w-10 shrink-0" />
        <Skeleton class="size-[18px] rounded-full shrink-0" />
        <Skeleton class="h-3.5 flex-1" />
      </div>
    </div>

    <div v-else-if="items.length === 0" class="flex items-center gap-3 px-4 py-4">
      <span class="size-8 rounded-lg bg-muted grid place-items-center shrink-0">
        <CalendarDays :size="15" class="text-muted-foreground" aria-hidden="true" />
      </span>
      <p class="text-[13px] text-muted-foreground">Nada marcado para hoje.</p>
    </div>

    <ul v-else class="divide-y divide-border">
      <li v-for="item in items" :key="`${item.type}-${item.id}`" class="flex items-center gap-3 px-4 py-2.5">
        <span
          class="w-14 shrink-0 text-[12px] tabular-nums whitespace-nowrap"
          :class="isNext(item) ? 'text-primary font-semibold' : 'text-muted-foreground'"
        >
          {{ timeText(item) }}
        </span>

        <DashboardTick
          v-if="item.type === 'task'"
          :done="item.is_done"
          :busy="busyIds.has(item.id)"
          :label="item.is_done ? `Reabrir ${item.title}` : `Concluir ${item.title}`"
          @toggle="emit('toggle', item)"
        />
        <span v-else class="size-5 shrink-0 grid place-items-center" aria-hidden="true">
          <span class="size-2 rounded-full" :style="{ backgroundColor: eventColor(item.color) }" />
        </span>

        <component
          :is="editLink(item) ? RouterLink : 'div'"
          :to="editLink(item) ?? undefined"
          class="min-w-0 flex-1"
          :class="editLink(item) && 'hover:opacity-80 transition-opacity'"
        >
          <p
            class="text-[14px] font-medium truncate"
            :class="item.is_done ? 'line-through text-muted-foreground' : 'text-foreground'"
          >
            {{ item.title }}
          </p>
          <p v-if="detail(item)" class="text-[12px] text-muted-foreground truncate">{{ detail(item) }}</p>
        </component>

        <span
          v-if="isNext(item)"
          class="shrink-0 text-[10px] font-semibold uppercase tracking-widest text-primary"
        >
          {{ next?.in_progress ? 'Agora' : 'Próximo' }}
        </span>
      </li>
    </ul>
  </div>
</template>
