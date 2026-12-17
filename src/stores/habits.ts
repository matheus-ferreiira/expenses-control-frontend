import { ref } from 'vue'
import { defineStore } from 'pinia'
import { habitsApi } from '@/services/api/habits'
import type { Habit, CreateHabitPayload, UpdateHabitPayload, LogHabitPayload } from '@/types/habits'
import { hasLogOn } from '@/features/habits/utils/habitHelpers'
import { toISODate } from '@/utils/date'

export const useHabitStore = defineStore('habits', () => {
  const habits = ref<Habit[]>([])
  const todayHabits = ref<Habit[]>([])
  const archivedHabits = ref<Habit[]>([])
  const loading = ref(false)
  const archivedLoading = ref(false)
  const error = ref<string | null>(null)

  /** Puts the server's version of a habit in every list that has it. */
  function replaceHabit(updated: Habit) {
    for (const list of [habits, todayHabits, archivedHabits]) {
      const idx = list.value.findIndex((h) => h.id === updated.id)
      if (idx !== -1) list.value[idx] = updated
    }
  }

  function findHabit(id: string): Habit | undefined {
    return (
      habits.value.find((h) => h.id === id) ??
      todayHabits.value.find((h) => h.id === id) ??
      archivedHabits.value.find((h) => h.id === id)
    )
  }

  async function fetchHabits() {
    loading.value = true
    error.value = null
    try {
      const result = await habitsApi.list({ per_page: 100 })
      habits.value = result.data
    } catch (e: unknown) {
      error.value = 'Erro ao carregar hábitos'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function fetchToday() {
    loading.value = true
    try {
      todayHabits.value = await habitsApi.today()
    } catch (e: unknown) {
      error.value = 'Erro ao carregar hábitos de hoje'
      throw e
    } finally {
      loading.value = false
    }
  }

  async function fetchArchived() {
    archivedLoading.value = true
    try {
      const result = await habitsApi.list({ per_page: 100, archived: true })
      archivedHabits.value = result.data
    } catch (e: unknown) {
      error.value = 'Erro ao carregar hábitos arquivados'
      throw e
    } finally {
      archivedLoading.value = false
    }
  }

  async function createHabit(payload: CreateHabitPayload): Promise<Habit> {
    try {
      const habit = await habitsApi.create(payload)
      habits.value.push(habit)
      return habit
    } catch (e: unknown) {
      error.value = 'Erro ao criar hábito'
      throw e
    }
  }

  async function updateHabit(id: string, payload: UpdateHabitPayload): Promise<Habit> {
    try {
      const updated = await habitsApi.update(id, payload)
      replaceHabit(updated)
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao atualizar hábito'
      throw e
    }
  }

  async function deleteHabit(id: string) {
    try {
      await habitsApi.delete(id)
      habits.value = habits.value.filter((h) => h.id !== id)
      todayHabits.value = todayHabits.value.filter((h) => h.id !== id)
      archivedHabits.value = archivedHabits.value.filter((h) => h.id !== id)
    } catch (e: unknown) {
      error.value = 'Erro ao excluir hábito'
      throw e
    }
  }

  async function logHabit(id: string, payload?: LogHabitPayload): Promise<Habit> {
    try {
      const updated = await habitsApi.log(id, payload)
      replaceHabit(updated)
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao registrar hábito'
      throw e
    }
  }

  async function unlogHabit(id: string, date?: string): Promise<Habit> {
    try {
      const updated = await habitsApi.unlog(id, date)
      replaceHabit(updated)
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao remover registro de hábito'
      throw e
    }
  }

  /**
   * Marks or unmarks a day (today or a past day). The tap shows at once; streaks and
   * progress come from the server's answer.
   */
  async function toggleDay(id: string, date: string): Promise<Habit> {
    const current = findHabit(id)
    if (!current) throw new Error('Hábito não encontrado')

    const wasDone = hasLogOn(current, date)
    const isToday = date === toISODate(new Date())
    const logs = wasDone
      ? current.logs.filter((l) => l.completed_date !== date)
      : [
          { id: `temp-${date}`, habit_id: id, completed_date: date, notes: null, created_at: new Date().toISOString() },
          ...current.logs,
        ].sort((a, b) => b.completed_date.localeCompare(a.completed_date))
    replaceHabit({ ...current, logs, done_today: isToday ? !wasDone : current.done_today })

    try {
      const updated = wasDone ? await habitsApi.unlog(id, date) : await habitsApi.log(id, { date })
      replaceHabit(updated)
      return updated
    } catch (e: unknown) {
      replaceHabit(current)
      error.value = wasDone ? 'Erro ao desmarcar o dia' : 'Erro ao marcar o dia'
      throw e
    }
  }

  /** Toggles today (kept for the dashboard and the quick add). */
  async function optimisticLog(id: string): Promise<void> {
    if (!findHabit(id)) return
    await toggleDay(id, toISODate(new Date()))
  }

  async function archiveHabit(id: string): Promise<Habit> {
    try {
      const updated = await habitsApi.archive(id)
      habits.value = habits.value.filter((h) => h.id !== id)
      todayHabits.value = todayHabits.value.filter((h) => h.id !== id)
      archivedHabits.value = [...archivedHabits.value.filter((h) => h.id !== id), updated]
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao arquivar hábito'
      throw e
    }
  }

  async function unarchiveHabit(id: string): Promise<Habit> {
    try {
      const updated = await habitsApi.unarchive(id)
      archivedHabits.value = archivedHabits.value.filter((h) => h.id !== id)
      habits.value = [...habits.value.filter((h) => h.id !== id), updated]
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao reativar hábito'
      throw e
    }
  }

  return {
    habits,
    todayHabits,
    archivedHabits,
    loading,
    archivedLoading,
    error,
    fetchHabits,
    fetchToday,
    fetchArchived,
    createHabit,
    updateHabit,
    deleteHabit,
    logHabit,
    unlogHabit,
    toggleDay,
    optimisticLog,
    archiveHabit,
    unarchiveHabit,
  }
})
