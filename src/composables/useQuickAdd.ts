import { ref } from 'vue'
import { useUiStore } from '@/stores/ui'

export type QuickAddAction = 'expense' | 'income' | 'transfer' | 'task' | 'habit' | 'event' | 'shopping' | 'note'

// Singleton de módulo: ação que o QuickAddDialog deve abrir direto (ex.: "Nova tarefa" na busca)
const requestedAction = ref<QuickAddAction | null>(null)

/** Abre o "+" global, opcionalmente já num formulário */
export function useQuickAdd() {
  const ui = useUiStore()

  function openQuickAdd(action?: QuickAddAction) {
    requestedAction.value = action ?? null
    ui.quickAddOpen = true
  }

  /** Lê e limpa a ação pedida (usado pelo QuickAddDialog ao abrir) */
  function takeRequestedAction(): QuickAddAction | null {
    const action = requestedAction.value
    requestedAction.value = null
    return action
  }

  return { openQuickAdd, takeRequestedAction }
}
