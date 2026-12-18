import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DashboardPage from '@/pages/DashboardPage.vue'
import { dashboardApi } from '@/services/api/dashboard'
import { useAuthStore } from '@/stores/auth'
import { useFinanceStore } from '@/stores/finance'
import { useUiStore } from '@/stores/ui'
import type { DashboardData, DashboardTask } from '@/types/dashboard'
import type { User } from '@/types/auth'

vi.mock('@/services/api/dashboard', () => ({
  dashboardApi: { get: vi.fn(), completeTask: vi.fn(), reopenTask: vi.fn(), moveTask: vi.fn() },
}))
const push = vi.fn()
const replace = vi.fn()
const route = reactive({ query: {} as Record<string, string> })
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRouter: () => ({ push, replace }),
  useRoute: () => route,
}))

const task = (over: Partial<DashboardTask>): DashboardTask => ({
  id: 't1',
  title: 'Pagar boleto',
  priority: 'normal',
  status: 'pending',
  is_done: false,
  due_date: '2026-12-17',
  due_time: null,
  is_recurring: false,
  ...over,
})

function payload(over: Partial<DashboardData> = {}): DashboardData {
  return {
    date: {
      today: '2026-12-17',
      tomorrow: '2026-12-18',
      weekday: 4,
      weekday_name: 'quinta-feira',
      now: '14:10',
      timezone: 'America/Sao_Paulo',
    },
    tasks: {
      overdue: [task({ id: 'late', title: 'Renovar CNH', due_date: '2026-12-16', due_time: '10:00' })],
      today_with_time: [],
      today_without_time: [task({}), task({ id: 'done', title: 'Regar plantas', is_done: true })],
      counts: { overdue: 23, today: 2, today_done: 1, today_open: 1 },
    },
    agenda: { items: [], next: null, events_count: 0 },
    bills: { until: '2026-12-24', items: [], count: 0, total_cents: 0, overdue_count: 0 },
    finance: {
      available_cents: 123456,
      reserve_cents: 0,
      month: {
        year: 2026,
        month: 12,
        income_cents: 500000,
        expenses_cents: 200000,
        leftover_cents: 300000,
        reserved_cents: 0,
      },
    },
    bank_review: { to_review_count: 3, connections_count: 1, last_updated_at: null },
    habits: null,
    ...over,
  }
}

async function open(modules: Record<string, boolean> = {}) {
  const auth = useAuthStore()
  auth.user = { name: 'Ana Souza', settings: { modules } } as unknown as User
  const wrapper = mount(DashboardPage, {
    global: {
      stubs: { AssistantQuickPanel: true, RouterLink: { template: '<a><slot /></a>' } },
    },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  route.query = {}
  vi.mocked(dashboardApi.get).mockResolvedValue(payload())
})

describe('Hoje', () => {
  it("shows the backend's day: date, progress, overdue total and what waits from the bank", async () => {
    const wrapper = await open()

    expect(wrapper.find('h1').text()).toBe('Quinta-feira, 17 de dezembro')
    expect(wrapper.text()).toContain('Boa tarde, Ana. Tarefas de hoje: 1 de 2.')
    expect(wrapper.text()).toContain('23 tarefas atrasadas')
    expect(wrapper.text()).toContain('3 transações do banco para lançar')
    expect(wrapper.text()).toContain('Era para ontem, 10:00')
    // 1 listed out of 23: the rest opens on Tarefas
    const all = wrapper.findAll('button').find((b) => b.text() === 'Ver todas (23)')!
    await all.trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'tasks', query: { view: 'overdue' } })
  })

  it('completes, reopens and moves a task to tomorrow, then reloads the day', async () => {
    const wrapper = await open()

    await wrapper.find('[aria-label="Concluir Pagar boleto"]').trigger('click')
    await flushPromises()
    expect(dashboardApi.completeTask).toHaveBeenCalledWith('t1')

    await wrapper.find('[aria-label="Reabrir Regar plantas"]').trigger('click')
    await flushPromises()
    expect(dashboardApi.reopenTask).toHaveBeenCalledWith('done')

    // The time it had is kept
    await wrapper.find('[aria-label="Passar Renovar CNH para amanhã"]').trigger('click')
    await flushPromises()
    expect(dashboardApi.moveTask).toHaveBeenCalledWith('late', '2026-12-18', '10:00')
    expect(dashboardApi.get).toHaveBeenCalledTimes(4)
  })

  it('shows habits only when the backend sends them, with the streak in its own unit', async () => {
    expect((await open()).text()).not.toContain('Hábitos')

    vi.mocked(dashboardApi.get).mockResolvedValue(
      payload({
        habits: {
          total: 1,
          done: 0,
          items: [
            {
              id: 'h1',
              name: 'Correr',
              color: null,
              icon: null,
              done_today: false,
              current_streak: 3,
              streak_unit: 'week',
            },
          ],
        },
      }),
    )
    expect((await open()).text()).toContain('3 semanas em sequência')
  })

  it('leaves out the timeline when Agenda and Tarefas are hidden', async () => {
    expect((await open()).text()).toContain('Agenda de hoje')
    expect((await open({ calendar: false, tasks: false })).text()).not.toContain('Agenda de hoje')
  })

  it('reloads when something is created with the "+"', async () => {
    await open()
    const ui = useUiStore()

    ui.quickAddOpen = true
    await flushPromises()
    expect(dashboardApi.get).toHaveBeenCalledTimes(1)
    ui.quickAddOpen = false
    await flushPromises()
    expect(dashboardApi.get).toHaveBeenCalledTimes(2)
    useFinanceStore().transactionsVersion++
    await flushPromises()
    expect(dashboardApi.get).toHaveBeenCalledTimes(3)
  })

  it('a ritual reminder highlights its assistant shortcut and leaves the address clean', async () => {
    route.query = { ritual: 'evening', from: 'push' }
    const wrapper = await open()

    expect(wrapper.get('assistant-quick-panel-stub').attributes('suggested')).toBe('Fechar o dia')
    expect(replace).toHaveBeenCalledWith({ query: { from: 'push' } })

    route.query = { ritual: 'weekly' }
    await flushPromises()
    expect(wrapper.get('assistant-quick-panel-stub').attributes('suggested')).toBe('Planejar a semana')
  })

  it('offers to try again when the day does not load', async () => {
    vi.mocked(dashboardApi.get).mockRejectedValueOnce(new Error('offline'))
    const wrapper = await open()
    expect(wrapper.find('[role="alert"]').text()).toContain('Não deu para carregar o seu dia')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Tentar novamente')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Finanças')
  })
})
