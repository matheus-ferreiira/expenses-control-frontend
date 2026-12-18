<script setup lang="ts">
import { ref, computed, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useKeyboardShortcut } from '@/composables/useKeyboardShortcut'
import { useTransactionFormLauncher } from '@/composables/useTransactionFormLauncher'
import { usePushNotifications } from '@/features/notifications/composables/usePushNotifications'
import AppSidebar from '@/components/shared/AppSidebar.vue'
import CommandPalette from '@/components/shared/CommandPalette.vue'
import QuickAddDialog from '@/components/shared/QuickAddDialog.vue'
import TransactionFormDialog from '@/features/finance/components/TransactionFormDialog.vue'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@ui/sheet'
import {
  Search, LayoutDashboard, CalendarDays, CheckSquare, ShoppingCart, MessageCircle, Wallet, Menu, Plus,
} from 'lucide-vue-next'
import { ROUTES } from '@/constants/routes'
import { moduleForRoute, type ModuleKey } from '@/constants/modules'

const ui = useUiStore()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
usePushNotifications()
useKeyboardShortcut()
const { transactionFormOpen, transactionFormPrefill } = useTransactionFormLauncher()

const mobileMenuOpen = ref(false)

function openSearch() {
  mobileMenuOpen.value = false
  ui.commandOpen = true
}

function openQuickAdd() {
  mobileMenuOpen.value = false
  ui.quickAddOpen = true
}

// ── Barra inferior (abaixo de lg): Hoje · 2º atalho · "+" · Finanças · Mais ──
interface BottomTab {
  icon: Component
  label: string
  route: string
}

// 2º atalho: o primeiro módulo visível desta lista (Agenda por padrão); o resto fica em "Mais"
const SECOND_TAB_CANDIDATES: (BottomTab & { module: ModuleKey | null })[] = [
  { icon: CalendarDays, label: 'Agenda', route: ROUTES.CALENDAR, module: 'calendar' },
  { icon: CheckSquare, label: 'Tarefas', route: ROUTES.TASKS, module: 'tasks' },
  { icon: ShoppingCart, label: 'Compras', route: ROUTES.PURCHASES, module: 'purchases' },
  { icon: MessageCircle, label: 'Assistente', route: ROUTES.ASSISTANT, module: null },
]

const bottomNavLeft = computed<BottomTab[]>(() => [
  { icon: LayoutDashboard, label: 'Hoje', route: ROUTES.DASHBOARD },
  SECOND_TAB_CANDIDATES.find((t) => t.module === null || auth.moduleEnabled(t.module))!,
])

const bottomNavRight: BottomTab[] = [
  { icon: Wallet, label: 'Finanças', route: ROUTES.FINANCE },
]

/** Aba ativa: a rota atual pertence ao módulo da aba (finance-*, prices-*…) */
function isNavActive(routeName: string) {
  const current = String(route.name ?? '')
  return current === routeName || moduleForRoute(current)?.root === routeName
}

/** "Mais" fica ativo nas telas que não têm aba própria */
const moreActive = computed(
  () => ![...bottomNavLeft.value, ...bottomNavRight].some((t) => isNavActive(t.route)),
)

function navTo(routeName: string) {
  router.push({ name: routeName })
}

/** Título da barra superior no celular: nome do módulo da página */
const mobileHeaderTitle = computed(
  () => moduleForRoute(String(route.name ?? ''))?.label ?? 'VaultOS',
)
</script>

<template>
  <div class="min-h-screen bg-background flex">

    <!-- Um só ponto de corte (lg, igual à Visão Geral): abaixo dele, barra superior + barra
         inferior + "Mais"; a partir dele, sidebar. Antes, entre 768 e 1023px apareciam os dois. -->

    <!-- ─── Desktop sidebar (lg+) ─────────────────────────────── -->
    <div class="hidden lg:flex fixed inset-y-0 left-0 z-40">
      <AppSidebar
        :open="ui.sidebarOpen"
        @toggle="ui.toggleSidebar"
        @search="ui.commandOpen = true"
        @quick-add="ui.quickAddOpen = true"
      />
    </div>

    <!-- ─── Mobile sidebar (Sheet) ───────────────────────────── -->
    <Sheet v-model:open="mobileMenuOpen">
      <SheetContent
        side="left"
        class="p-0 border-r-0 w-full max-w-full [&>button]:hidden bg-background border-r"
      >
        <SheetTitle class="sr-only">Menu</SheetTitle>
        <SheetDescription class="sr-only">Todas as telas, busca e adicionar</SheetDescription>
        <AppSidebar
          :open="true"
          :mobile="true"
          @toggle="mobileMenuOpen = false"
          @search="openSearch"
          @quick-add="openQuickAdd"
          @navigate="mobileMenuOpen = false"
        />
      </SheetContent>
    </Sheet>

    <!-- ─── Main area ─────────────────────────────────────────── -->
    <div
      class="flex flex-col flex-1 min-w-0 min-h-screen transition-[margin] duration-300 ease-in-out"
      :class="ui.sidebarOpen ? 'lg:ml-72' : 'lg:ml-14'"
    >
      <!-- Mobile top bar (below lg) -->
      <div class="lg:hidden flex items-center h-11 px-4 shrink-0">
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="text-[15px] font-semibold text-foreground tracking-tight select-none">Vault</span>
          <span class="text-[9px] font-medium tracking-widest uppercase leading-none px-1 py-0.5 rounded  select-none text-muted-foreground border-border">Beta</span>
        </div>
        <span class="flex-1 text-center text-[14px] font-semibold text-foreground">{{ mobileHeaderTitle }}</span>
        <button
          class="p-1 rounded-md transition-all shrink-0 text-muted-foreground"
          @click="ui.commandOpen = true"
        >
          <Search :size="17" />
        </button>
      </div>

      <!-- Page content — extra bottom padding on mobile for bottom nav -->
      <main class="flex-1 overflow-auto pb-[64px] lg:pb-0">
        <!-- Transição de rota via animation + :key — <Transition> exigiria raiz única,
             e várias páginas têm sheets como irmãos no root do template -->
        <RouterView v-slot="{ Component }">
          <div :key="String(route.name)" class="page-enter">
            <component :is="Component" />
          </div>
        </RouterView>
      </main>
    </div>

    <!-- ─── Mobile bottom navigation ───────────────────────── -->
    <nav class="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background backdrop-blur-md">
      <div class="relative grid grid-cols-5 h-16">
        <!-- Left 2 items -->
        <button
          v-for="item in bottomNavLeft"
          :key="item.route"
          class="flex flex-col items-center justify-center gap-0.5 h-full text-[10px] min-h-[56px] transition-colors border-t-2"
          :class="isNavActive(item.route)
            ? 'border-primary text-primary font-semibold'
            : 'border-transparent text-muted-foreground font-medium'"
          @click="navTo(item.route)"
        >
          <component
            :is="item.icon"
            :size="20"
            :stroke-width="isNavActive(item.route) ? 2.25 : 1.75"
          />
          {{ item.label }}
        </button>

        <!-- FAB center — protrudes 24px above the bar -->
        <div class="relative">
          <button
            class="absolute left-1/2 -translate-x-1/2 -top-6 size-14 rounded-full bg-primary text-primary-foreground grid place-items-center   ring-2 ring-background active:scale-95 transition-transform"
            aria-label="Adicionar"
            @click="ui.quickAddOpen = true"
          >
            <Plus :size="24" :stroke-width="2.5" />
          </button>
        </div>

        <!-- Right items -->
        <button
          v-for="item in bottomNavRight"
          :key="item.route"
          class="flex flex-col items-center justify-center gap-0.5 h-full text-[10px] min-h-[56px] transition-colors border-t-2"
          :class="isNavActive(item.route)
            ? 'border-primary text-primary font-semibold'
            : 'border-transparent text-muted-foreground font-medium'"
          @click="navTo(item.route)"
        >
          <component
            :is="item.icon"
            :size="20"
            :stroke-width="isNavActive(item.route) ? 2.25 : 1.75"
          />
          {{ item.label }}
        </button>

        <!-- "Mais" — abre o menu completo (sidebar mobile); ativo nas telas sem aba própria -->
        <button
          class="flex flex-col items-center justify-center gap-0.5 h-full text-[10px] min-h-[56px] transition-colors border-t-2"
          :class="moreActive
            ? 'border-primary text-primary font-semibold'
            : 'border-transparent text-muted-foreground font-medium'"
          @click="mobileMenuOpen = true"
        >
          <Menu :size="20" :stroke-width="moreActive ? 2.25 : 1.75" />
          Mais
        </button>
      </div>
    </nav>

    <!-- ─── Global overlays ──────────────────────────────────── -->
    <CommandPalette />
    <QuickAddDialog />
    <TransactionFormDialog
      :open="transactionFormOpen"
      :prefill="transactionFormPrefill"
      @update:open="transactionFormOpen = $event"
    />
  </div>
</template>

<style scoped>
@keyframes page-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}

.page-enter {
  animation: page-in 150ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .page-enter {
    animation: none;
  }
}
</style>
