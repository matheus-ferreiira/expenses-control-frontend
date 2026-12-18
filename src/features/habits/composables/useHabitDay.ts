import { useToast } from '@/composables/useToast'
import { useHabitStore } from '@/stores/habits'
import { firstApiError } from '@/utils/apiError'

/** Marcar e desmarcar um dia, com o aviso quando não dá. Devolve se deu certo. */
export function useHabitDay() {
  const store = useHabitStore()
  const toast = useToast()

  async function setDay(id: string, date: string, done: boolean): Promise<boolean> {
    try {
      await store.setDay(id, date, done)
      return true
    } catch (e) {
      toast.error(firstApiError(e) ?? (done ? 'Não deu para marcar o dia' : 'Não deu para desmarcar o dia'))
      return false
    }
  }

  return { setDay }
}
