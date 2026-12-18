import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HabitsPage from '@/pages/habits/HabitsPage.vue'
import { habitsApi } from '@/services/api/habits'
import type { Habit } from '@/types/habits'

vi.mock('@/services/api/habits', () => ({
  habitsApi: {
    list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
    archive: vi.fn(), unarchive: vi.fn(), log: vi.fn(), unlog: vi.fn(), heatmap: vi.fn(),
  },
}))
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => toasts }))

const route = reactive({ name: 'habits', query: {} as Record<string, string | undefined> })
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({
    replace: vi.fn(async (to: { query: Record<string, string | undefined> }) => void (route.query = { ...to.query })),
  }),
}))

/** Quinta-feira */
const TODAY = '2026-12-17'

function habit(over: Partial<Habit>): Habit {
  return {
    id: 'ler', user_id: 'u1', name: 'Ler', category: null, description: null, frequency: 'daily', schedule: 'daily',
    target_frequency: 1, target_days: [], color: null, icon: null, is_active: true, is_archived: false,
    current_streak: 0, longest_streak: 0, streak_unit: 'day', completion_rate_7d: 0, completion_rate_30d: 0,
    done_today: false, due_today: true, period_done: 0, period_target: 1, logs: [], start_date: '2026-06-01',
    created_at: '2026-06-01T12:00:00Z', updated_at: '', ...over,
  }
}
const logOn = (...dates: string[]) =>
  dates.map((date) => ({ id: date, completed_date: date, notes: null, created_at: '' }))

let active: Habit[]
let archived: Habit[]
let wrapper: VueWrapper

async function open(query: Record<string, string> = {}) {
  route.query = query
  wrapper = mount(HabitsPage, {
    attachTo: document.body,
    global: { stubs: { PageHeader: { template: '<div><slot name="actions" /></div>' } } },
  })
  await flushPromises()
}

function button(label: string | RegExp, root: ParentNode = document): HTMLButtonElement {
  const matches = (text: string | null | undefined) =>
    typeof label === 'string' ? text?.trim() === label : label.test(text?.trim() ?? '')
  const found = [...root.querySelectorAll('button')].find((b) => matches(b.getAttribute('aria-label')) || matches(b.textContent))
  if (!found) throw new Error(`No button "${label}"`)
  return found
}
async function click(label: string | RegExp, root?: ParentNode) {
  button(label, root).click()
  await flushPromises()
}
async function type(selector: string, value: string) {
  const field = document.querySelector<HTMLInputElement>(selector)!
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
/** Sair do campo. O relógio anda um pouco: o Vue ignora evento com o mesmo horário em que o campo surgiu */
async function leave(selector: string) {
  vi.setSystemTime(Date.now() + 1000)
  document.querySelector(selector)!.dispatchEvent(new Event('blur'))
  await flushPromises()
}
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!
const pressed = (label: string | RegExp, root?: ParentNode) => button(label, root).getAttribute('aria-pressed') === 'true'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  vi.useFakeTimers({ now: new Date(`${TODAY}T15:00:00`), toFake: ['Date'] })
  window.matchMedia = ((media: string) => ({
    matches: false, media, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia

  active = [
    habit({ logs: logOn('2026-12-16', '2026-12-15'), current_streak: 2, longest_streak: 5 }),
    habit({
      id: 'academia', name: 'Academia', frequency: 'weekly', schedule: 'weekly', target_frequency: 3, streak_unit: 'week',
      period_done: 3, period_target: 3, due_today: false, current_streak: 4,
    }),
  ]
  archived = [habit({ id: 'antigo', name: 'Correr', is_archived: true, is_active: false })]
  vi.mocked(habitsApi.list).mockImplementation(async (params) => ({ data: params?.archived ? archived : active }) as never)
  vi.mocked(habitsApi.log).mockImplementation(async (id, date) => {
    const h = active.find((x) => x.id === id)!
    return { ...h, logs: [...logOn(date), ...h.logs], done_today: date === TODAY || h.done_today, current_streak: 3 }
  })
  vi.mocked(habitsApi.update).mockImplementation(async (id, patch) => ({ ...active.find((h) => h.id === id)!, ...patch }) as Habit)
  vi.mocked(habitsApi.create).mockImplementation(async (payload) => habit({ id: 'novo', ...payload } as Partial<Habit>))
})
afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('HabitsPage', () => {
  it('separa o que é para hoje e mostra o resumo do dia', async () => {
    await open()
    const [todayGroup, others] = wrapper.findAll('section').map((s) => s.text())
    expect(todayGroup).toContain('Ler')
    expect(todayGroup).not.toContain('Academia')
    expect(others).toContain('3 de 3 nesta semana')
    expect(wrapper.text()).toContain('Falta 1 hábito para fechar o dia')
    expect(wrapper.text()).toContain('Arquivados (1)')
  })

  it('marca hoje na hora e traz a sequência do backend', async () => {
    await open()
    await click('Ler: hoje')
    expect(habitsApi.log).toHaveBeenCalledWith('ler', TODAY)
    expect(pressed('Ler: hoje')).toBe(true)
    expect(wrapper.text()).toContain('3 dias')
    expect(wrapper.text()).toContain('Tudo feito por hoje')
  })

  it('marca um dia que passou, sem mexer no de hoje', async () => {
    await open()
    await click('Ler: segunda-feira, 14 de dezembro')
    expect(habitsApi.log).toHaveBeenCalledWith('ler', '2026-12-14')
    expect(pressed('Ler: segunda-feira, 14 de dezembro')).toBe(true)
    expect(pressed('Ler: hoje')).toBe(false)
  })

  it('dois toques seguidos: a resposta do primeiro não apaga o segundo, e o erro volta só o que falhou', async () => {
    const replies: { ok: (h: Habit) => void; fail: (e: Error) => void }[] = []
    vi.mocked(habitsApi.log).mockImplementation(() => new Promise((ok, fail) => replies.push({ ok, fail })))
    await open()
    await click('Ler: segunda-feira, 14 de dezembro')
    await click('Ler: hoje')
    expect(replies).toHaveLength(1) // o segundo espera o primeiro

    replies[0]!.ok({ ...active[0]!, logs: logOn('2026-12-16', '2026-12-15', '2026-12-14'), current_streak: 3 })
    await flushPromises()
    expect(pressed('Ler: hoje')).toBe(true)

    replies[1]!.fail(new Error('500'))
    await flushPromises()
    expect(pressed('Ler: hoje')).toBe(false)
    expect(pressed('Ler: segunda-feira, 14 de dezembro')).toBe(true)
    expect(wrapper.text()).toContain('3 dias')
    expect(toasts.error).toHaveBeenCalledWith('Não deu para marcar o dia')
  })

  it('cria "3x por semana", o que antes não dava', async () => {
    await open()
    await click('Novo hábito')
    await type('#habit-name', 'Nadar')
    await click(/^Frequência/, dialog())
    await click('Vezes por semana')
    await click('Criar hábito')
    expect(habitsApi.create).toHaveBeenCalledWith({
      name: 'Nadar', description: null, frequency_type: 'weekly', target_frequency: 3, target_days: [],
      start_date: TODAY, color: null, icon: null,
    })
  })

  it('dias fixos só salvam com algum dia escolhido', async () => {
    await open()
    await click('Novo hábito')
    await type('#habit-name', 'Violão')
    await click(/^Frequência/, dialog())
    await click('Dias fixos')
    expect(button('Criar hábito').disabled).toBe(true)
    await click('Ter')
    await click('Criar hábito')
    expect(vi.mocked(habitsApi.create).mock.lastCall![0]).toMatchObject({ frequency_type: 'custom', target_days: [2] })
  })

  it('busca tudo de novo ao voltar para o app no dia seguinte', async () => {
    await open()
    vi.setSystemTime(new Date('2026-12-18T08:00:00'))
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(habitsApi.list).toHaveBeenCalledTimes(4)
    await click('Ler: hoje')
    expect(habitsApi.log).toHaveBeenCalledWith('ler', '2026-12-18')
  })
})

describe('detalhe do hábito', () => {
  it('abre pelo link, limpa a URL e avisa quando não existe', async () => {
    await open({ habit: 'ler' })
    expect(dialog().textContent).toContain('Recorde')
    expect(route.query.habit).toBeUndefined()
    wrapper.unmount()

    await open({ habit: 'sumiu' })
    expect(toasts.info).toHaveBeenCalledWith('Esse hábito não existe mais')
  })

  it('salva cada campo sozinho, e a frequência vai inteira', async () => {
    await open({ habit: 'ler' })
    await click('Adicionar anotações')
    await type('textarea', 'Antes de dormir')
    await leave('textarea')
    expect(habitsApi.update).toHaveBeenLastCalledWith('ler', { description: 'Antes de dormir' })

    await click(/^Frequência/, dialog())
    await click('Dias fixos')
    expect(button('Salvar frequência').disabled).toBe(true)
    await click('Seg')
    await click('Salvar frequência')
    expect(habitsApi.update).toHaveBeenLastCalledWith('ler', { frequency_type: 'custom', target_frequency: 1, target_days: [1] })
  })

  it('mostra o motivo quando o backend recusa, e volta o valor', async () => {
    await open({ habit: 'ler' })
    vi.mocked(habitsApi.update).mockRejectedValue({ response: { data: { errors: { name: ['Nome repetido.'] } } } })
    await click(/^Editar título/)
    await type('textarea', 'Outro')
    await leave('textarea')
    expect(toasts.error).toHaveBeenCalledWith('Nome repetido.')
    expect(dialog().textContent).not.toContain('Outro')
  })

  it('no calendário, marca dias de meses que não vieram na lista', async () => {
    vi.mocked(habitsApi.heatmap).mockResolvedValue([
      { date: '2026-09-01', count: 1 }, { date: '2026-09-02', count: 0 }, { date: '2026-12-16', count: 1 },
    ])
    await open({ habit: 'ler' })
    await click('Mês anterior')
    await click('Mês anterior')
    expect(habitsApi.heatmap).not.toHaveBeenCalled() // outubro ainda está nos 90 dias
    await click('Mês anterior')
    expect(habitsApi.heatmap).toHaveBeenCalledOnce()
    expect(pressed('terça-feira, 1 de setembro')).toBe(true)

    await click('quarta-feira, 2 de setembro')
    expect(habitsApi.log).toHaveBeenCalledWith('ler', '2026-09-02')
    expect(pressed('quarta-feira, 2 de setembro')).toBe(true)

    vi.mocked(habitsApi.unlog).mockRejectedValue(new Error('500'))
    await click('terça-feira, 1 de setembro')
    expect(pressed('terça-feira, 1 de setembro')).toBe(true)
  })

  it('arquivar tira da lista e pode ser desfeito', async () => {
    vi.mocked(habitsApi.archive).mockResolvedValue({ ...active[0]!, is_archived: true, is_active: false })
    vi.mocked(habitsApi.unarchive).mockResolvedValue(active[0]!)
    await open({ habit: 'ler' })
    await click('Arquivar hábito')
    expect(wrapper.text()).toContain('Arquivados (2)')
    expect(wrapper.text()).toContain('Nenhum hábito para hoje')

    toasts.success.mock.lastCall![2].onClick()
    await flushPromises()
    expect(habitsApi.unarchive).toHaveBeenCalledWith('ler')
    expect(wrapper.text()).toContain('Arquivados (1)')
    expect(wrapper.findAll('section')[0]!.text()).toContain('Ler')
  })

  it('excluir pergunta antes', async () => {
    await open({ habit: 'ler' })
    await click('Excluir hábito')
    expect(habitsApi.delete).not.toHaveBeenCalled()
    await click('Excluir')
    expect(habitsApi.delete).toHaveBeenCalledWith('ler')
    expect(wrapper.text()).not.toContain('Ler')
  })
})
