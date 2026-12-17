import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CalendarPage from '@/pages/calendar/CalendarPage.vue'
import CalendarMonthGrid from './components/CalendarMonthGrid.vue'
import EventRecurrenceFields from './components/EventRecurrenceFields.vue'
import { calendarApi } from '@/services/api/calendar'
import { useAuthStore } from '@/stores/auth'
import type { CalendarEvent } from '@/types/calendar'
import type { User } from '@/types/auth'

vi.mock('@/services/api/calendar', () => ({
  calendarApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), upcoming: vi.fn() },
}))
const route = { name: 'calendar', query: {} as Record<string, string> }
const replace = vi.fn()
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace }),
}))

/** Treino: every Tuesday 22:00–23:00 in Brasília, which is already Wednesday in UTC. */
function occurrence(day: string, over: Partial<CalendarEvent> = {}): CalendarEvent {
  const next = new Date(`${day}T12:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  const utcDay = next.toISOString().slice(0, 10)
  return {
    id: `treino:${day}`,
    event_id: 'treino',
    series_id: 'treino',
    is_recurring: true,
    occurrence_date: day,
    user_id: 'u1',
    title: 'Treino',
    description: null,
    location: 'Academia',
    start_date: `${utcDay}T01:00:00.000000Z`,
    end_date: `${utcDay}T02:00:00.000000Z`,
    start_day: day,
    end_day: day,
    is_all_day: false,
    color: 'green',
    source: 'manual',
    external_id: null,
    recurrence_rule: 'FREQ=WEEKLY;BYDAY=TU',
    created_at: '',
    updated_at: '',
    ...over,
  }
}

const dentist = occurrence('2026-12-18', {
  id: 'dentista',
  event_id: 'dentista',
  series_id: null,
  is_recurring: false,
  title: 'Dentista',
  location: null,
  start_date: '2026-12-18T12:00:00.000000Z',
  end_date: '2026-12-18T13:00:00.000000Z',
  recurrence_rule: null,
})

let wrapper: VueWrapper
async function open(desktop = false) {
  window.matchMedia = ((query: string) => ({
    matches: desktop,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
  useAuthStore().user = { name: 'Ana', timezone: 'America/Sao_Paulo' } as unknown as User
  wrapper = mount(CalendarPage, {
    attachTo: document.body,
    global: { stubs: { PageHeader: { template: '<div><slot name="actions" /></div>' } } },
  })
  await flushPromises()
}

/** Sheets and dialogs are teleported to <body> */
function button(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim().startsWith(label),
  )
  if (!found) throw new Error(`No button "${label}"`)
  return found as HTMLButtonElement
}
async function click(label: string) {
  button(label).click()
  await flushPromises()
}
async function fill(selector: string, value: string) {
  const input = document.querySelector<HTMLInputElement>(selector)!
  input.value = value
  input.dispatchEvent(new Event('input'))
  input.dispatchEvent(new Event('change'))
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T15:00:00Z') })
  setActivePinia(createPinia())
  vi.resetAllMocks()
  route.query = {}
  vi.mocked(calendarApi.list).mockResolvedValue([dentist, occurrence('2026-12-22'), occurrence('2026-12-29')])
})
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('Agenda', () => {
  it("lists the next 30 days, each event on the user's own day", async () => {
    await open()

    expect(calendarApi.list).toHaveBeenCalledWith({ start_date: '2026-12-17', end_date: '2027-01-16' })
    const days = wrapper.findAll('section h3').map((h) => h.text())
    expect(days).toEqual(['Amanhã, sexta-feira, 18 de dezembro', 'terça-feira, 22 de dezembro', 'terça-feira, 29 de dezembro'])
    expect(wrapper.text()).toContain('22:00')
  })

  it('changes only the opened day of a repeating event', async () => {
    await open()
    await wrapper.findAll('section button')[1]!.trigger('click')
    await fill('#event-title', 'Treino leve')
    await fill('#event-location', '')
    await click('Salvar')
    expect(calendarApi.update).not.toHaveBeenCalled()
    await click('Só este dia')

    expect(calendarApi.update).toHaveBeenCalledWith(
      'treino',
      {
        title: 'Treino leve',
        start_date: '2026-12-23T01:00:00.000Z',
        end_date: '2026-12-23T02:00:00.000Z',
        is_all_day: false,
        color: 'green',
        location: null,
        description: null,
      },
      { scope: 'occurrence', occurrence_date: '2026-12-22' },
    )
  })

  it('moves the hour of the whole series from the opened day, carrying the end along', async () => {
    await open()
    await wrapper.findAll('section button')[2]!.trigger('click')
    await fill('input[aria-label="Hora de início"]', '20:30')
    await click('Salvar')
    await click('Toda a série')

    const [id, payload, target] = vi.mocked(calendarApi.update).mock.calls[0]!
    expect(id).toBe('treino')
    expect(payload).toMatchObject({
      start_date: '2026-12-29T23:30:00.000Z',
      end_date: '2026-12-30T00:30:00.000Z',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=TU',
    })
    expect(target).toEqual({ scope: 'series', occurrence_date: '2026-12-29' })
  })

  it('does not ask which days when the repetition itself changes', async () => {
    await open()
    await wrapper.findAll('section button')[1]!.trigger('click')
    const fields = wrapper.findComponent(EventRecurrenceFields)
    fields.vm.$emit('update:modelValue', { ...fields.props('modelValue'), days: [2, 4] })
    await flushPromises()
    await click('Salvar toda a série')

    expect(vi.mocked(calendarApi.update).mock.calls[0]![1].recurrence_rule).toBe('FREQ=WEEKLY;BYDAY=TU,TH')
    expect(vi.mocked(calendarApi.update).mock.calls[0]![2]).toEqual({ scope: 'series', occurrence_date: '2026-12-22' })
  })

  it('deletes one day or a single event, after asking', async () => {
    await open()
    await wrapper.findAll('section button')[1]!.trigger('click')
    await click('Excluir evento')
    await click('Só este dia')
    expect(calendarApi.delete).toHaveBeenCalledWith('treino', { scope: 'occurrence', occurrence_date: '2026-12-22' })

    await wrapper.findAll('section button')[0]!.trigger('click')
    await click('Excluir evento')
    expect(calendarApi.delete).toHaveBeenCalledTimes(1)
    const confirm = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
      (b) => b.textContent?.trim() === 'Excluir',
    )!
    confirm.click()
    await flushPromises()
    expect(calendarApi.delete).toHaveBeenLastCalledWith('dentista', undefined)
  })

  it('moves only the dragged day of a repeating event, at the same hour', async () => {
    await open(true)
    await click('Mês')
    const grid = wrapper.findComponent(CalendarMonthGrid)
    const days = grid.props('weeks').flat()
    expect(days.find((d) => d.key === '2026-12-22')!.events.map((e) => e.title)).toEqual(['Treino'])
    expect(days.find((d) => d.key === '2026-12-23')!.events).toEqual([])

    grid.vm.$emit('dropEvent', 'treino:2026-12-22', '2026-12-22', days.find((d) => d.key === '2026-12-24'))
    await flushPromises()

    expect(calendarApi.update).toHaveBeenCalledWith(
      'treino',
      { start_date: '2026-12-25T01:00:00.000Z', end_date: '2026-12-25T02:00:00.000Z' },
      { scope: 'occurrence', occurrence_date: '2026-12-22' },
    )
  })

  it('creates an all-day event that repeats, with plain dates', async () => {
    await open()
    await click('Novo evento')
    await fill('#event-title', 'Feira')
    await click('Dia todo')
    await click('Toda semana')
    await click('Criar evento')

    expect(calendarApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Feira',
        start_date: '2026-12-17',
        end_date: '2026-12-17',
        is_all_day: true,
        recurrence_rule: 'FREQ=WEEKLY;BYDAY=TH',
      }),
    )
  })

  it('opens the event Hoje links to', async () => {
    route.query = { event: 'treino:2026-12-22' }
    await open()

    expect(replace).toHaveBeenCalledWith({ query: {} })
    expect(document.querySelector<HTMLInputElement>('#event-title')!.value).toBe('Treino')
  })

  it('offers to try again when the agenda does not load', async () => {
    vi.mocked(calendarApi.list).mockRejectedValueOnce(new Error('offline'))
    await open()
    expect(wrapper.text()).toContain('Não deu para carregar a agenda')

    await click('Tentar novamente')
    expect(wrapper.text()).toContain('Dentista')
  })
})
