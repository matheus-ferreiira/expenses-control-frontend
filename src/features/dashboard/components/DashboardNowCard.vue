<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronRight, CircleCheck, Inbox } from 'lucide-vue-next'
import { Skeleton } from '@ui/skeleton'
import { ROUTES } from '@/constants/routes'
import type { DashboardAgenda, DashboardBankReview } from '@/types/dashboard'

/** "Agora": what is happening or comes next today, and what is waiting (overdue tasks, "A lançar"). */
const props = defineProps<{
  next: DashboardAgenda['next'] | null
  now: string | null
  overdueCount: number
  bankReview: DashboardBankReview | null
  loading?: boolean
}>()

const emit = defineEmits<{
  'show-overdue': []
}>()

const router = useRouter()

const toReview = computed(() => props.bankReview?.to_review_count ?? 0)
const hasBank = computed(() => (props.bankReview?.connections_count ?? 0) > 0)

const nextDetail = computed(() => {
  const item = props.next
  if (!item) return ''
  const parts: string[] = []
  if (item.in_progress) {
    parts.push(item.end_time ? `Agora, até ${item.end_time}` : 'Agora')
  } else {
    parts.push(item.end_time ? `${item.time}–${item.end_time}` : `Às ${item.time}`)
  }
  if (item.type === 'task') parts.push('Tarefa')
  if (item.location) parts.push(item.location)
  return parts.join(' · ')
})

const calmText = computed(() =>
  hasBank.value ? 'Nada atrasado e nada para lançar do banco.' : 'Nada atrasado.',
)
</script>

<template>
  <div class="bg-card rounded-lg p-4">
    <div class="flex items-center justify-between gap-3 mb-3">
      <p class="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Agora</p>
      <span v-if="now && !loading" class="text-[12px] tabular-nums text-muted-foreground">{{ now }}</span>
    </div>

    <div v-if="loading" class="space-y-3">
      <div class="flex items-center gap-3">
        <Skeleton class="size-8 rounded-lg shrink-0" />
        <div class="flex-1 space-y-1.5">
          <Skeleton class="h-3.5 w-2/3" />
          <Skeleton class="h-3 w-1/3" />
        </div>
      </div>
      <Skeleton class="h-9 w-full rounded-md" />
    </div>

    <template v-else>
      <!-- What is next -->
      <div v-if="next" class="flex items-center gap-3">
        <span class="size-8 rounded-lg bg-muted grid place-items-center shrink-0">
          <CalendarDays v-if="next.type === 'event'" :size="15" class="text-primary" aria-hidden="true" />
          <CircleCheck v-else :size="15" class="text-primary" aria-hidden="true" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-[14px] font-medium truncate">{{ next.title }}</p>
          <p class="text-[12px] text-muted-foreground truncate tabular-nums">{{ nextDetail }}</p>
        </div>
      </div>
      <div v-else class="flex items-center gap-3">
        <span class="size-8 rounded-lg bg-muted grid place-items-center shrink-0">
          <CalendarDays :size="15" class="text-muted-foreground" aria-hidden="true" />
        </span>
        <p class="text-[14px] font-medium">Nada mais marcado para hoje</p>
      </div>

      <!-- What is waiting -->
      <button
        v-if="overdueCount > 0"
        type="button"
        class="mt-3 w-full flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2 text-[12px] hover:opacity-80 transition-opacity"
        @click="emit('show-overdue')"
      >
        <span class="inline-flex items-center gap-2 min-w-0">
          <AlertTriangle :size="14" class="text-destructive shrink-0" aria-hidden="true" />
          <span class="truncate">{{ overdueCount }} {{ overdueCount === 1 ? 'tarefa atrasada' : 'tarefas atrasadas' }}</span>
        </span>
        <ChevronRight :size="14" class="text-muted-foreground shrink-0" aria-hidden="true" />
      </button>

      <button
        v-if="toReview > 0"
        type="button"
        class="w-full flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2 text-[12px] hover:opacity-80 transition-opacity"
        :class="overdueCount > 0 ? 'mt-2' : 'mt-3'"
        @click="router.push({ name: ROUTES.FINANCE_CONNECTIONS_REVIEW })"
      >
        <span class="inline-flex items-center gap-2 min-w-0">
          <Inbox :size="14" class="text-warning shrink-0" aria-hidden="true" />
          <span class="truncate">
            {{ toReview }} {{ toReview === 1 ? 'transação do banco' : 'transações do banco' }} para lançar
          </span>
        </span>
        <ChevronRight :size="14" class="text-muted-foreground shrink-0" aria-hidden="true" />
      </button>

      <div
        v-if="overdueCount === 0 && toReview === 0"
        class="mt-3 flex items-center gap-2 rounded-md bg-muted px-2.5 py-2 text-[12px] font-medium text-success"
      >
        <CheckCircle2 :size="14" class="shrink-0" aria-hidden="true" />
        <span>{{ calmText }}</span>
      </div>
    </template>
  </div>
</template>
