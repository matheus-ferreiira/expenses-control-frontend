import { ref } from 'vue'
import { defineStore } from 'pinia'
import { habitsApi } from '@/services/api/habits'
import { userToday } from '@/composables/useUserToday'
import { toHabitPayload } from '@/features/habits/utils/habitHelpers'
import type { CreateHabitPayload, Habit, HabitFields } from '@/types/habits'

type HabitChange = Partial<HabitFields & Pick<Habit, 'name' | 'description'>>

export const useHabitStore = defineStore('habits', () => {
  const habits = ref<Habit[]>([])
  const archivedHabits = ref<Habit[]>([])
  const loading = ref(false)

  function findHabit(id: string): Habit | undefined {
    return [...habits.value, ...archivedHabits.value].find((h) => h.id === id)
  }

  function patchHabit(id: string, patch: (habit: Habit) => Habit) {
    for (const list of [habits, archivedHabits]) {
      const idx = list.value.findIndex((h) => h.id === id)
      if (idx !== -1) list.value[idx] = patch(list.value[idx]!)
    }
  }

  async function fetchHabits() {
    loading.value = true
    try {
      habits.value = (await habitsApi.list({ per_page: 100 })).data
    } finally {
      loading.value = false
    }
  }

  async function fetchArchived() {
    archivedHabits.value = (await habitsApi.list({ per_page: 100, archived: true })).data
  }

  async function createHabit(payload: CreateHabitPayload): Promise<Habit> {
    const habit = await habitsApi.create(payload)
    habits.value.push(habit)
    return habit
  }

  // ── Mudanças num hábito ────────────────────────────────────────────────────

  const queue = new Map<string, Promise<Habit>>()
  /** Última resposta do backend durante uma sequência de mudanças */
  const confirmed = new Map<string, Habit>()

  /**
   * Mostra a mudança na hora; sequência e percentuais vêm na resposta. Mudanças seguidas no mesmo hábito
   * vão uma de cada vez e só a última resposta troca o hábito na tela: a de uma anterior apagaria o dia
   * que acabou de ser marcado.
   */
  async function change(
    id: string,
    apply: (habit: Habit) => Habit,
    undo: (habit: Habit) => Habit,
    send: () => Promise<Habit>,
  ): Promise<Habit> {
    patchHabit(id, apply)
    const before = queue.get(id)?.catch(() => undefined)
    const request = Promise.resolve(before).then(send)
    queue.set(id, request)
    const isLatest = () => queue.get(id) === request

    try {
      const updated = await request
      confirmed.set(id, updated)
      if (isLatest()) patchHabit(id, () => updated)
      return updated
    } catch (e) {
      const last = confirmed.get(id)
      patchHabit(id, isLatest() && last ? () => last : undo)
      throw e
    } finally {
      if (isLatest()) {
        queue.delete(id)
        confirmed.delete(id)
      }
    }
  }

  async function updateHabit(id: string, patch: HabitChange): Promise<Habit> {
    const current = findHabit(id)
    const previous = Object.fromEntries(
      (Object.keys(patch) as (keyof HabitChange)[]).map((key) => [key, current?.[key]]),
    ) as HabitChange
    return change(
      id,
      (habit) => ({ ...habit, ...patch }),
      (habit) => ({ ...habit, ...previous }),
      () => habitsApi.update(id, toHabitPayload(patch)),
    )
  }

  /** Marca ou desmarca um dia (hoje ou passado). */
  async function setDay(id: string, date: string, done: boolean): Promise<Habit> {
    const mark = (value: boolean) => (habit: Habit): Habit => {
      const others = habit.logs.filter((l) => l.completed_date !== date)
      const log = { id: `temp-${date}`, completed_date: date, notes: null, created_at: '' }
      return {
        ...habit,
        logs: value ? [...others, log].sort((a, b) => b.completed_date.localeCompare(a.completed_date)) : others,
        done_today: date === userToday() ? value : habit.done_today,
      }
    }
    return change(id, mark(done), mark(!done), () => (done ? habitsApi.log(id, date) : habitsApi.unlog(id, date)))
  }

  async function deleteHabit(id: string) {
    await habitsApi.delete(id)
    habits.value = habits.value.filter((h) => h.id !== id)
    archivedHabits.value = archivedHabits.value.filter((h) => h.id !== id)
  }

  async function archiveHabit(id: string): Promise<Habit> {
    const updated = await habitsApi.archive(id)
    habits.value = habits.value.filter((h) => h.id !== id)
    archivedHabits.value = [...archivedHabits.value.filter((h) => h.id !== id), updated]
    return updated
  }

  async function unarchiveHabit(id: string): Promise<Habit> {
    const updated = await habitsApi.unarchive(id)
    archivedHabits.value = archivedHabits.value.filter((h) => h.id !== id)
    // Mesma ordem da API: do mais antigo para o mais novo
    habits.value = [...habits.value.filter((h) => h.id !== id), updated].sort((a, b) =>
      a.created_at.localeCompare(b.created_at),
    )
    return updated
  }

  return {
    habits,
    archivedHabits,
    loading,
    fetchHabits,
    fetchArchived,
    createHabit,
    updateHabit,
    setDay,
    deleteHabit,
    archiveHabit,
    unarchiveHabit,
  }
})
