import { onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ROUTES } from '@/constants/routes'
import type { ModuleKey } from '@/constants/modules'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'

/** "G + tecla" → página. Atalho de módulo oculto não faz nada. */
export const GO_SHORTCUTS: Record<string, { route: string; module: ModuleKey | null }> = {
  d: { route: ROUTES.DASHBOARD, module: null },
  f: { route: ROUTES.FINANCE, module: null },
  m: { route: ROUTES.FINANCE_GOALS, module: null },
  a: { route: ROUTES.CALENDAR, module: 'calendar' },
  t: { route: ROUTES.TASKS, module: 'tasks' },
  c: { route: ROUTES.PURCHASES, module: 'purchases' },
  p: { route: ROUTES.PRICES, module: 'prices' },
  h: { route: ROUTES.HABITS, module: 'habits' },
  n: { route: ROUTES.NOTES, module: 'notes' },
  b: { route: ROUTES.BOOKMARKS, module: 'bookmarks' },
}

/** Rótulo do atalho de uma rota ("G F"), ou '' se não houver */
export function goShortcutFor(routeName: string): string {
  const entry = Object.entries(GO_SHORTCUTS).find(([, s]) => s.route === routeName)
  return entry ? `G ${entry[0].toUpperCase()}` : ''
}

function isTyping(target: HTMLElement | null): boolean {
  if (!target) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

/**
 * Atalhos globais (registrado uma vez no AppLayout):
 * - Ctrl/⌘ K → busca
 * - G + tecla → página (GO_SHORTCUTS)
 * - N → "+" global, exceto nas páginas com `meta.handlesNewKey` (Tarefas, Agenda, Hábitos, Notas),
 *   que criam o próprio item.
 *
 * Escuta na fase de captura para rodar antes dos atalhos das páginas e poder consumir a
 * 2ª tecla do "G + tecla" (sem isso, "G N" na tela de Tarefas também criava uma tarefa).
 */
export function useKeyboardShortcut() {
  const router = useRouter()
  const route = useRoute()
  const ui = useUiStore()
  const auth = useAuthStore()

  let waitingForSecond = false
  let resetTimer: ReturnType<typeof setTimeout> | undefined

  function handleKeydown(e: KeyboardEvent) {
    if (!e.key) return
    const target = e.target as HTMLElement | null
    if (isTyping(target)) return

    const key = e.key.toLowerCase()

    // Ctrl+K / Cmd+K → command palette
    if ((e.ctrlKey || e.metaKey) && key === 'k') {
      e.preventDefault()
      ui.commandOpen = !ui.commandOpen
      return
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return
    // Com uma janela aberta (sheet/dialog), as teclas são dela
    if (ui.commandOpen || ui.quickAddOpen || target?.closest?.('[role="dialog"]')) return

    // 2ª tecla do "G + tecla" — vem antes do N, senão "G N" abria o "+"
    if (waitingForSecond) {
      clearTimeout(resetTimer)
      waitingForSecond = false
      const shortcut = GO_SHORTCUTS[key]
      if (shortcut) {
        // Consome a tecla: a página atual não deve reagir a ela
        e.preventDefault()
        e.stopImmediatePropagation()
        if (shortcut.module === null || auth.moduleEnabled(shortcut.module)) {
          router.push({ name: shortcut.route })
        }
      }
      return
    }

    if (key === 'g') {
      waitingForSecond = true
      resetTimer = setTimeout(() => {
        waitingForSecond = false
      }, 1000)
      return
    }

    // N → quick add (a página trata o N quando tem formulário próprio)
    if (key === 'n' && !route.meta.handlesNewKey) {
      e.preventDefault()
      ui.quickAddOpen = true
    }
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown, { capture: true }))
  onUnmounted(() => {
    clearTimeout(resetTimer)
    window.removeEventListener('keydown', handleKeydown, { capture: true })
  })
}
