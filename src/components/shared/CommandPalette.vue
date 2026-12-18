<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { ROUTES } from '@/constants/routes'
import { MODULES, type ModuleKey } from '@/constants/modules'
import { goShortcutFor } from '@/composables/useKeyboardShortcut'
import { useQuickAdd } from '@/composables/useQuickAdd'
import { useTransactionFormLauncher } from '@/composables/useTransactionFormLauncher'
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from '@ui/command'
import {
  LayoutDashboard,
  CheckSquare,
  Flame,
  Target,
  CalendarDays,
  CalendarPlus,
  Wallet,
  PlugZap,
  Landmark,
  CreditCard,
  PieChart,
  Tag,
  Inbox,
  FileText,
  Bookmark,
  ShoppingCart,
  Settings,
  MessageCircle,
  TrendingDown,
  TrendingUp,
} from 'lucide-vue-next'

const ui = useUiStore()
const auth = useAuthStore()
const router = useRouter()
const { openQuickAdd } = useQuickAdd()
const { openTransactionForm } = useTransactionFormLauncher()

const open = computed({
  get: () => ui.commandOpen,
  set: (v) => (ui.commandOpen = v),
})

interface PaletteItem {
  label: string
  icon: Component
  /** Classe de cor do ícone (cor de módulo só no ícone) */
  iconClass?: string
  /** Módulo que pode ser ocultado: item some junto */
  module: ModuleKey | null
  shortcut?: string
  run: () => void
}

interface PaletteGroup {
  heading: string
  items: PaletteItem[]
}

/** Espera o dialog da busca fechar antes de abrir outro (foco e animação) */
const AFTER_CLOSE_MS = 200

function closeThen(fn: () => void, delay = AFTER_CLOSE_MS) {
  ui.commandOpen = false
  if (delay === 0) fn()
  else setTimeout(fn, delay)
}

function go(routeName: string) {
  closeThen(() => router.push({ name: routeName }), 0)
}

const ICON_COLORS: Record<string, string> = Object.fromEntries(MODULES.map((m) => [m.root, m.colorClass]))

function page(label: string, icon: Component, route: string, module: ModuleKey | null = null): PaletteItem {
  return {
    label,
    icon,
    iconClass: ICON_COLORS[route],
    module,
    shortcut: goShortcutFor(route),
    run: () => go(route),
  }
}

// Mesma ordem da sidebar. Relatórios gerais (/reports) estão incompletos: fora da busca.
const ALL_GROUPS: PaletteGroup[] = [
  {
    heading: 'Ações',
    items: [
      { label: 'Nova despesa', icon: TrendingDown, iconClass: 'text-destructive', module: null,
        run: () => closeThen(() => openTransactionForm({ type: 'expense' })) },
      { label: 'Nova receita', icon: TrendingUp, iconClass: 'text-success', module: null,
        run: () => closeThen(() => openTransactionForm({ type: 'income' })) },
      { label: 'Nova tarefa', icon: CheckSquare, iconClass: 'text-accent-blue', module: 'tasks',
        run: () => closeThen(() => openQuickAdd('task')) },
      { label: 'Novo evento', icon: CalendarPlus, iconClass: 'text-accent-violet', module: 'calendar',
        run: () => closeThen(() => openQuickAdd('event')) },
      { label: 'Nova nota', icon: FileText, iconClass: 'text-accent-amber', module: 'notes',
        run: () => closeThen(() => router.push({ name: ROUTES.NOTES, query: { new: '1' } }), 0) },
      { label: 'Perguntar ao assistente', icon: MessageCircle, iconClass: 'text-primary', module: null,
        run: () => go(ROUTES.ASSISTANT) },
    ],
  },
  {
    heading: 'Páginas',
    items: [
      page('Hoje', LayoutDashboard, ROUTES.DASHBOARD),
      page('Assistente', MessageCircle, ROUTES.ASSISTANT),
      page('Agenda', CalendarDays, ROUTES.CALENDAR, 'calendar'),
      page('Tarefas', CheckSquare, ROUTES.TASKS, 'tasks'),
      page('Finanças', Wallet, ROUTES.FINANCE),
      page('Compras', ShoppingCart, ROUTES.PURCHASES, 'purchases'),
      page('Preços', Tag, ROUTES.PRICES, 'prices'),
      page('Hábitos', Flame, ROUTES.HABITS, 'habits'),
      page('Notas', FileText, ROUTES.NOTES, 'notes'),
      page('Bookmarks', Bookmark, ROUTES.BOOKMARKS, 'bookmarks'),
    ],
  },
  {
    heading: 'Finanças',
    items: [
      page('Contas', Landmark, ROUTES.FINANCE_ACCOUNTS),
      page('Cartões', CreditCard, ROUTES.FINANCE_CARDS),
      page('Bancos conectados', PlugZap, ROUTES.FINANCE_CONNECTIONS),
      page('A lançar', Inbox, ROUTES.FINANCE_CONNECTIONS_REVIEW),
      page('Orçamento', PieChart, ROUTES.FINANCE_BUDGET),
      page('Metas', Target, ROUTES.FINANCE_GOALS),
      page('Categorias', Tag, ROUTES.FINANCE_CATEGORIES),
      page('Relatório mensal', PieChart, ROUTES.FINANCE_REPORTS),
    ],
  },
  {
    heading: 'Sistema',
    items: [page('Configurações', Settings, ROUTES.SETTINGS)],
  },
]

const groups = computed(() =>
  ALL_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.module === null || auth.moduleEnabled(item.module)),
  })).filter((group) => group.items.length > 0),
)
</script>

<template>
  <CommandDialog v-model:open="open">
    <CommandInput placeholder="Buscar páginas e ações..." />
    <CommandList>
      <CommandEmpty>Nada encontrado.</CommandEmpty>
      <template v-for="(group, idx) in groups" :key="group.heading">
        <CommandSeparator v-if="idx > 0" />
        <CommandGroup :heading="group.heading">
          <CommandItem
            v-for="item in group.items"
            :key="group.heading + item.label"
            :value="group.heading + ' ' + item.label"
            @select="item.run()"
          >
            <component :is="item.icon" :size="14" class="mr-2 shrink-0" :class="item.iconClass ?? 'text-muted-foreground'" />
            <span>{{ item.label }}</span>
            <span v-if="item.shortcut" class="ml-auto text-[10px] font-mono text-muted-foreground">
              {{ item.shortcut }}
            </span>
          </CommandItem>
        </CommandGroup>
      </template>
    </CommandList>
  </CommandDialog>
</template>
