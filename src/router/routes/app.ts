import type { RouteRecordRaw } from 'vue-router'
import { ROUTES } from '@/constants/routes'

export const appRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/AppLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: { name: ROUTES.DASHBOARD },
      },
      {
        path: 'dashboard',
        name: ROUTES.DASHBOARD,
        component: () => import('@/pages/DashboardPage.vue'),
      },
      // Produtividade
      {
        path: 'assistant',
        name: ROUTES.ASSISTANT,
        component: () => import('@/pages/AssistantPage.vue'),
      },
      // meta.module: módulo que pode ser ocultado em Configurações (guards.ts manda para Hoje)
      // meta.handlesNewKey: a página usa a tecla N para criar (o "+" global não abre)
      {
        path: 'tasks',
        name: ROUTES.TASKS,
        component: () => import('@/pages/tasks/TasksPage.vue'),
        meta: { module: 'tasks', handlesNewKey: true },
      },
      {
        path: 'tasks/:id',
        redirect: (to) => ({ name: ROUTES.TASKS, query: { task: String(to.params.id) } }),
      },
      {
        path: 'habits',
        name: ROUTES.HABITS,
        component: () => import('@/pages/habits/HabitsPage.vue'),
        meta: { module: 'habits', handlesNewKey: true },
      },
      {
        path: 'habits/:id',
        name: ROUTES.HABIT_DETAIL,
        component: () => import('@/pages/habits/HabitDetailPage.vue'),
        meta: { module: 'habits' },
      },
      {
        path: 'calendar',
        name: ROUTES.CALENDAR,
        component: () => import('@/pages/calendar/CalendarPage.vue'),
        meta: { module: 'calendar', handlesNewKey: true },
      },
      {
        path: 'finance',
        name: ROUTES.FINANCE,
        component: () => import('@/pages/finance/FinancePage.vue'),
      },
      {
        // Tela antiga fundida na Visão Geral — mantém links/atalhos funcionando
        path: 'finance/transactions',
        name: ROUTES.FINANCE_TRANSACTIONS,
        redirect: { name: ROUTES.FINANCE },
      },
      {
        path: 'finance/accounts',
        name: ROUTES.FINANCE_ACCOUNTS,
        component: () => import('@/pages/finance/AccountsPage.vue'),
      },
      {
        path: 'finance/cards',
        name: ROUTES.FINANCE_CARDS,
        component: () => import('@/pages/finance/CardsPage.vue'),
      },
      {
        path: 'finance/reports',
        name: ROUTES.FINANCE_REPORTS,
        component: () => import('@/pages/finance/MonthlyReportPage.vue'),
      },
      {
        path: 'finance/reports/yearly',
        name: ROUTES.FINANCE_REPORTS_YEARLY,
        component: () => import('@/pages/finance/YearlyReportPage.vue'),
      },
      {
        path: 'finance/categories',
        name: ROUTES.FINANCE_CATEGORIES,
        component: () => import('@/pages/finance/CategoriesPage.vue'),
      },
      {
        path: 'finance/budget',
        name: ROUTES.FINANCE_BUDGET,
        component: () => import('@/pages/finance/BudgetPage.vue'),
      },
      {
        path: 'finance/goals',
        name: ROUTES.FINANCE_GOALS,
        component: () => import('@/pages/finance/GoalsPage.vue'),
      },
      {
        path: 'finance/connections',
        name: ROUTES.FINANCE_CONNECTIONS,
        component: () => import('@/pages/finance/BankConnectionsPage.vue'),
      },
      {
        path: 'finance/connections/review',
        name: ROUTES.FINANCE_CONNECTIONS_REVIEW,
        component: () => import('@/pages/finance/BankReviewPage.vue'),
      },
      {
        // Incompleta: fora da sidebar e da busca (só por link direto)
        path: 'reports',
        name: ROUTES.REPORTS,
        component: () => import('@/pages/ReportsPage.vue'),
      },
      // Preços
      {
        path: 'prices',
        name: ROUTES.PRICES,
        component: () => import('@/pages/prices/PricesDashboardPage.vue'),
        meta: { module: 'prices' },
      },
      {
        path: 'prices/records',
        name: ROUTES.PRICES_RECORDS,
        component: () => import('@/pages/prices/PriceRecordsPage.vue'),
        meta: { module: 'prices' },
      },
      {
        path: 'prices/products',
        name: ROUTES.PRICES_PRODUCTS,
        component: () => import('@/pages/prices/PriceProductsPage.vue'),
        meta: { module: 'prices' },
      },
      {
        path: 'prices/products/:id',
        name: ROUTES.PRICES_PRODUCT_DETAIL,
        component: () => import('@/pages/prices/PriceProductDetailPage.vue'),
        meta: { module: 'prices' },
      },
      {
        path: 'prices/purchases',
        name: ROUTES.PRICES_PURCHASES,
        component: () => import('@/pages/prices/PricePurchasesPage.vue'),
        meta: { module: 'prices' },
      },
      // Pessoal
      {
        path: 'purchases',
        name: ROUTES.PURCHASES,
        component: () => import('@/pages/purchases/PurchasesPage.vue'),
        meta: { module: 'purchases' },
      },
      {
        path: 'notes',
        name: ROUTES.NOTES,
        component: () => import('@/pages/notes/NotesPage.vue'),
        meta: { module: 'notes' },
      },
      {
        path: 'bookmarks',
        name: ROUTES.BOOKMARKS,
        component: () => import('@/pages/BookmarksPage.vue'),
        meta: { module: 'bookmarks' },
      },
      // Sistema
      {
        path: 'settings',
        name: ROUTES.SETTINGS,
        component: () => import('@/pages/SettingsPage.vue'),
      },
    ],
  },
]
