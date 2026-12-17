import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { dashboardApi } from '@/services/api/dashboard'
import { habitsApi } from '@/services/api/habits'
import { useAuthStore } from '@/stores/auth'
import { useFinanceStore } from '@/stores/finance'
import { useUiStore } from '@/stores/ui'
import { useToast } from '@/composables/useToast'
import type { DashboardData, DashboardHabit } from '@/types/dashboard'

/** A task row anywhere on Hoje (timeline, "Sem horário", "Atrasadas") */
export interface DashboardTaskRef {
  id: string
  title: string
  is_done: boolean
  due_time?: string | null
}

/**
 * Hoje comes ready from GET /dashboard (dates, counts and money computed by the backend in the user's
 * timezone). Quick actions call the module APIs and then reload the payload silently.
 */
export function useDashboard() {
  const authStore = useAuthStore()
  const financeStore = useFinanceStore()
  const ui = useUiStore()
  const toast = useToast()

  const data = ref<DashboardData | null>(null)
  const loading = ref(true)
  const error = ref(false)
  /** Rows with an action in flight (task or habit ids) */
  const busyIds = ref<Set<string>>(new Set())

  // Only the latest request may write: a slow reload must not overwrite a newer one
  let lastRequest = 0

  async function load(options: { silent?: boolean } = {}): Promise<void> {
    const request = ++lastRequest
    if (!options.silent) loading.value = true
    try {
      const result = await dashboardApi.get()
      if (request !== lastRequest) return
      data.value = result
      error.value = false
    } catch {
      // A failed silent reload keeps what is on screen
      if (request === lastRequest && !data.value) error.value = true
    } finally {
      if (request === lastRequest) loading.value = false
    }
  }

  async function withBusy(id: string, action: () => Promise<unknown>, failure: string): Promise<boolean> {
    if (busyIds.value.has(id)) return false
    busyIds.value = new Set(busyIds.value).add(id)
    try {
      await action()
      return true
    } catch {
      toast.error(failure)
      return false
    } finally {
      // The row stays busy until the reload, so it never flashes back to its old state
      await load({ silent: true })
      const next = new Set(busyIds.value)
      next.delete(id)
      busyIds.value = next
    }
  }

  /** Tick: completes an open task, reopens a done one */
  async function toggleTask(task: DashboardTaskRef): Promise<void> {
    const reopening = task.is_done
    const ok = await withBusy(
      task.id,
      () => (reopening ? dashboardApi.reopenTask(task.id) : dashboardApi.completeTask(task.id)),
      reopening ? 'Não deu para reabrir a tarefa' : 'Não deu para concluir a tarefa',
    )
    if (ok && !reopening) toast.success('Tarefa concluída')
  }

  async function moveToTomorrow(task: DashboardTaskRef): Promise<void> {
    const tomorrow = data.value?.date.tomorrow
    if (!tomorrow) return
    const ok = await withBusy(
      task.id,
      () => dashboardApi.moveTask(task.id, tomorrow, task.due_time ?? null),
      'Não deu para mudar a data',
    )
    if (ok) toast.success('Ficou para amanhã')
  }

  async function toggleHabit(habit: DashboardHabit): Promise<void> {
    const today = data.value?.date.today
    if (!today) return
    await withBusy(
      habit.id,
      () => (habit.done_today ? habitsApi.unlog(habit.id, today) : habitsApi.log(habit.id, { date: today })),
      'Não deu para marcar o hábito',
    )
  }

  const firstName = computed(() => (authStore.user?.name ?? '').trim().split(' ')[0] ?? '')

  /** From the user's local time sent by the backend */
  const greeting = computed(() => {
    const hour = Number(data.value?.date.now.slice(0, 2) ?? new Date().getHours())
    if (hour < 12) return 'Bom dia'
    if (hour < 18) return 'Boa tarde'
    return 'Boa noite'
  })

  // Back to the app (PWA) or to the tab: the day may have changed, reload quietly
  function onVisible(): void {
    if (document.visibilityState === 'visible' && data.value) void load({ silent: true })
  }

  // Something created with the global "+": tasks, events and habits are saved before its sheet closes;
  // the transaction form opens after it and bumps transactionsVersion when it saves
  watch(
    () => ui.quickAddOpen,
    (open) => {
      if (!open) void load({ silent: true })
    },
  )
  watch(
    () => financeStore.transactionsVersion,
    () => void load({ silent: true }),
  )

  onMounted(() => {
    void load()
    document.addEventListener('visibilitychange', onVisible)
  })
  onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

  return {
    data,
    loading,
    error,
    busyIds,
    firstName,
    greeting,
    load,
    toggleTask,
    moveToTomorrow,
    toggleHabit,
  }
}
