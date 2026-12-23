import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UpcomingMonthsCard from './UpcomingMonthsCard.vue'
import { financeApi } from '@/services/api/finance'
import { formatCurrency } from '@/utils/currency'
import type { BalanceProjection } from '@/types/finance'

vi.mock('@/services/api/finance', () => ({ financeApi: { getBalanceProjection: vi.fn() } }))

const brl = (value: number) => formatCurrency(value)
const row = (month: string, balance: number, dayToDay: number | null, withDayToDay: number | null) => ({
  month,
  balance,
  day_to_day: dayToDay,
  balance_with_day_to_day: withDayToDay,
  budget_month: dayToDay === null ? null : '2026-12',
})

function mountCard() {
  return mount(UpcomingMonthsCard, {
    global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
  })
}

beforeEach(() => vi.resetAllMocks())

describe('UpcomingMonthsCard', () => {
  it('shows each month with only the scheduled part and with the budget day to day', async () => {
    const projection: BalanceProjection = {
      has_budget: true,
      months: [row('2026-12', 1875.34, 850, 1025.34), row('2027-01', 3989.63, 1620, 2519.63), row('2027-02', -120, 1620, -1740)],
    }
    vi.mocked(financeApi.getBalanceProjection).mockResolvedValue(projection)
    const wrapper = mountCard()
    await flushPromises()

    expect(wrapper.text()).toContain('Só o fixo')
    expect(wrapper.text()).toContain('Com o dia a dia')
    const rows = wrapper.findAll('li button')
    expect(rows).toHaveLength(3)
    // Year on the first month and when it turns
    expect(rows[0]!.text()).toContain('Dezembro 2026')
    expect(rows[1]!.text()).toContain('Janeiro 2027')
    expect(rows[2]!.text()).toMatch(/^Fevereiro\s*-?R\$/)
    expect(rows[1]!.text()).toContain(brl(3989.63))
    expect(rows[1]!.text()).toContain(brl(2519.63))
    expect(rows[2]!.findAll('span.text-destructive')).toHaveLength(2)
    expect(rows[1]!.attributes('aria-label')).toBe(`Abrir janeiro de 2027: no fim do mês, só o fixo ${brl(3989.63)}, com o dia a dia ${brl(2519.63)}`)
    // The example is the first whole month, not what is left of this one
    expect(wrapper.text()).toContain(`(janeiro: ${brl(1620)})`)
    expect(wrapper.get('a').text()).toContain('Ajustar orçamento')

    await rows[2]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([['2027-02']])
  })

  it('without a budget gives the scheduled part only and points to the budget', async () => {
    vi.mocked(financeApi.getBalanceProjection).mockResolvedValue({
      has_budget: false,
      months: [row('2026-12', 500, null, null), row('2027-01', 900, null, null)],
    })
    const wrapper = mountCard()
    await flushPromises()

    expect(wrapper.text()).not.toContain('Com o dia a dia')
    expect(wrapper.text()).toContain('o gasto do dia a dia não')
    expect(wrapper.findAll('li button')[1]!.text()).toContain(brl(900))
    expect(wrapper.get('a').attributes('href')).toBe('/finance/budget')
    expect(wrapper.get('a').text()).toContain('Definir orçamento')
  })

  it('marks a month the budget does not reach yet and disappears when the forecast fails', async () => {
    vi.mocked(financeApi.getBalanceProjection).mockResolvedValue({
      has_budget: true,
      months: [row('2026-12', 300, null, null), row('2027-01', 700, 400, 300)],
    })
    const wrapper = mountCard()
    await flushPromises()
    expect(wrapper.findAll('li button')[0]!.text()).toContain('—')
    expect(wrapper.findAll('li button')[0]!.attributes('aria-label')).toContain('sem orçamento')

    vi.mocked(financeApi.getBalanceProjection).mockRejectedValue(new Error('network'))
    await (wrapper.vm as unknown as { reload: () => Promise<void> }).reload()
    await flushPromises()
    expect(wrapper.find('li').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })
})
