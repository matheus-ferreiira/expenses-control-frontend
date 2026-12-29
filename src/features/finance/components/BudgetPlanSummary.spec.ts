import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BudgetPlanSummary from './BudgetPlanSummary.vue'
import { formatCurrency } from '@/utils/currency'
import type { BudgetPlan } from '@/types/finance'

const brl = (value: number) => formatCurrency(value)

function plan(overrides: Partial<BudgetPlan> = {}): BudgetPlan {
  return {
    month: '2027-01',
    budget_id: 'b1',
    income: { total: 5600, confirmed: 0, pending: 5600, items: [] },
    fixed: { total: 2080.4, confirmed: 0, pending: 2080.4, items: [] },
    day_to_day: { limits: 1540, planned: 1540, spent: 0, scheduled: 0, items: [] },
    outside: { total: 0, confirmed: 0, pending: 0, uncategorized: 0, categories: [] },
    spending: { total: 3620.4, done: 0 },
    leftover: 1979.6,
    saved: { confirmed: 0, pending: 0 },
    goals: { total: 0, items: [] },
    ...overrides,
  }
}

const lines = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('dl > div').map((line) => [line.get('dt').text(), line.get('dd > span').text()])

describe('BudgetPlanSummary', () => {
  it('is one sum: comes in, minus fixed bills, minus day to day, leaves what is left to save', () => {
    const wrapper = mount(BudgetPlanSummary, { props: { plan: plan() } })

    expect(lines(wrapper)).toEqual([
      ['Entra', brl(5600)],
      ['Contas fixas', `−${brl(2080.4)}`],
      ['Dia a dia', `−${brl(1540)}`],
    ])
    expect(wrapper.text()).toContain('Sobra')
    expect(wrapper.get('.text-\\[20px\\]').text()).toBe(brl(1979.6))
    expect(wrapper.get('.text-\\[20px\\]').classes()).toContain('text-success')
    expect(wrapper.text()).toContain('Para guardar neste mês')
    expect(wrapper.text()).toContain(`${brl(0)}`)
    expect(wrapper.text()).toContain(`de ${brl(3620.4)}`)
  })

  it('shows spending above the limits, outside the budget and what was already saved', () => {
    const wrapper = mount(BudgetPlanSummary, {
      props: {
        plan: plan({
          income: { total: 5600, confirmed: 2500, pending: 3100, items: [] },
          day_to_day: { limits: 1540, planned: 1560, spent: 900, scheduled: 0, items: [] },
          outside: { total: 55, confirmed: 55, pending: 0, uncategorized: 15, categories: [] },
          spending: { total: 3695.4, done: 955 },
          leftover: 1904.6,
          saved: { confirmed: 600, pending: 0 },
        }),
      },
    })

    expect(lines(wrapper).map(([label]) => label)).toEqual(['Entra', 'Contas fixas', 'Dia a dia', 'Fora do orçamento'])
    expect(wrapper.text()).toContain(`${brl(2500)} já recebido`)
    expect(wrapper.text()).toContain(`${brl(20)} acima dos limites`)
    expect(wrapper.text()).toContain(`${brl(600)} já guardado`)
  })

  it('warns when the month goes negative, when nothing comes in and when there are no limits', () => {
    const negative = mount(BudgetPlanSummary, {
      props: { plan: plan({ budget_id: null, income: { total: 0, confirmed: 0, pending: 0, items: [] }, leftover: -2080.4 }) },
    })
    expect(negative.get('.text-\\[20px\\]').classes()).toContain('text-destructive')
    expect(negative.text()).toContain('Nada entra neste mês')
    expect(negative.text()).toContain('Sem limites neste mês')

    const past = mount(BudgetPlanSummary, { props: { plan: plan({ leftover: -10 }), past: true } })
    expect(past.text()).toContain('Sobrou')
    expect(past.text()).toContain(`Sai ${brl(10)} a mais do que entra.`)
  })
})
