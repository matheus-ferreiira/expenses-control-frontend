import type { Component } from 'vue'
import {
  Wallet,
  Tag,
  CheckSquare,
  Flame,
  CalendarDays,
  FileText,
  Bookmark,
  ShoppingCart,
  LayoutDashboard,
  BarChart3,
  Settings,
  MessageCircle,
} from 'lucide-vue-next'
import { ROUTES } from './routes'

/**
 * Identidade visual de cada módulo — FONTE ÚNICA para ícone + cor.
 * A cor de módulo aparece APENAS em ícones/dots/gráficos (lei do design system);
 * botões, CTAs e seleção continuam sempre `primary`.
 */
export interface ModuleDef {
  /** Prefixo do nome de rota (route.name.startsWith) */
  prefix: string
  label: string
  /** Rota raiz do módulo */
  root: string
  icon: Component
  /** Classe de cor do ícone (text-accent-* ou text-primary) */
  colorClass: string
}

export const MODULES: ModuleDef[] = [
  { prefix: 'assistant', label: 'Assistente', root: ROUTES.ASSISTANT, icon: MessageCircle, colorClass: 'text-primary' },
  { prefix: 'finance',   label: 'Finanças',  root: ROUTES.FINANCE,   icon: Wallet,          colorClass: 'text-primary' },
  { prefix: 'prices',    label: 'Preços',    root: ROUTES.PRICES,    icon: Tag,             colorClass: 'text-accent-cyan' },
  { prefix: 'task',      label: 'Tarefas',   root: ROUTES.TASKS,     icon: CheckSquare,     colorClass: 'text-accent-blue' },
  { prefix: 'habit',     label: 'Hábitos',   root: ROUTES.HABITS,    icon: Flame,           colorClass: 'text-accent-orange' },
  { prefix: 'calendar',  label: 'Agenda',    root: ROUTES.CALENDAR,  icon: CalendarDays,    colorClass: 'text-accent-violet' },
  { prefix: 'note',      label: 'Notas',     root: ROUTES.NOTES,     icon: FileText,        colorClass: 'text-accent-amber' },
  { prefix: 'bookmark',  label: 'Bookmarks', root: ROUTES.BOOKMARKS, icon: Bookmark,        colorClass: 'text-accent-rose' },
  { prefix: 'purchase',  label: 'Compras',   root: ROUTES.PURCHASES, icon: ShoppingCart,    colorClass: 'text-accent-lime' },
  { prefix: 'dashboard', label: 'Hoje',      root: ROUTES.DASHBOARD, icon: LayoutDashboard, colorClass: 'text-primary' },
  { prefix: 'reports',   label: 'Relatórios', root: ROUTES.REPORTS,  icon: BarChart3,       colorClass: 'text-primary' },
  { prefix: 'settings',  label: 'Configurações', root: ROUTES.SETTINGS, icon: Settings,     colorClass: 'text-muted-foreground' },
]

/** Módulo dono da rota atual (pelo prefixo do nome da rota) */
export function moduleForRoute(routeName: string): ModuleDef | undefined {
  return MODULES.find((m) => routeName.startsWith(m.prefix))
}

// ── Módulos que podem ser ocultados em Configurações ─────────────────────────
// Hoje, Assistente e Finanças sempre aparecem. Ocultar só esconde (menu, barra,
// busca, "+", atalhos e rotas); nada é apagado.

export type ModuleKey = 'calendar' | 'tasks' | 'purchases' | 'prices' | 'habits' | 'notes' | 'bookmarks'

export interface ToggleableModuleDef {
  key: ModuleKey
  label: string
  description: string
  /** Rota raiz do módulo */
  root: string
  icon: Component
  /** Visível para quem nunca escolheu (padrão vem do código, nunca gravado no banco) */
  defaultEnabled: boolean
}

/** Ordem = ordem do menu e de Configurações */
export const TOGGLEABLE_MODULES: ToggleableModuleDef[] = [
  { key: 'calendar',  label: 'Agenda',    description: 'Eventos e compromissos',       root: ROUTES.CALENDAR,  icon: CalendarDays, defaultEnabled: true },
  { key: 'tasks',     label: 'Tarefas',   description: 'Tarefas e listas',             root: ROUTES.TASKS,     icon: CheckSquare,  defaultEnabled: true },
  { key: 'purchases', label: 'Compras',   description: 'Lista do mercado',             root: ROUTES.PURCHASES, icon: ShoppingCart, defaultEnabled: true },
  { key: 'prices',    label: 'Preços',    description: 'Preços de produtos e compras', root: ROUTES.PRICES,    icon: Tag,          defaultEnabled: false },
  { key: 'habits',    label: 'Hábitos',   description: 'Hábitos do dia a dia',         root: ROUTES.HABITS,    icon: Flame,        defaultEnabled: false },
  { key: 'notes',     label: 'Notas',     description: 'Notas livres',                 root: ROUTES.NOTES,     icon: FileText,     defaultEnabled: false },
  { key: 'bookmarks', label: 'Bookmarks', description: 'Links salvos',                 root: ROUTES.BOOKMARKS, icon: Bookmark,     defaultEnabled: false },
]

/**
 * O módulo está visível? A escolha gravada em `user.settings.modules` vence;
 * sem escolha, vale o padrão do código. Chave desconhecida = sempre visível.
 */
export function isModuleEnabled(settings: unknown, key: string): boolean {
  const modules = (settings as { modules?: Record<string, unknown> } | null | undefined)?.modules
  const explicit = modules?.[key]
  if (typeof explicit === 'boolean') return explicit
  return TOGGLEABLE_MODULES.find((m) => m.key === key)?.defaultEnabled ?? true
}
