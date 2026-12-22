import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TransactionList from './TransactionList.vue'
import { formatCurrency as brl } from '@/utils/currency'
import type { Transaction } from '@/types/finance'

let seq = 0
const tx = (date: string, overrides: Partial<Transaction> = {}) =>
  ({ id: `t${++seq}`, type: 'expense', amount: 10, description: `Item ${seq}`, transaction_date: date, status: 'confirmed', is_recurring: false, ...overrides }) as Transaction

const today = '2026-10-26'
const confirmed = Array.from({ length: 25 }, (_, i) => tx(`2026-10-${String(i + 1).padStart(2, '0')}`))
const scheduled = [tx('2026-10-31', { status: 'pending', amount: 700, description: 'Aluguel' }), tx('2026-10-30', { status: 'pending', type: 'income', amount: 2500, description: 'Salário' })]

const rows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('li[id^="tx-"]')
const toConfirm = (wrapper: ReturnType<typeof mount>) => wrapper.get('section[aria-labelledby="tx-to-confirm"]')

describe('transaction list', () => {
  it('opens "A confirmar" on top, nearest first, with what comes in and goes out', () => {
    const wrapper = mount(TransactionList, { props: { transactions: [...confirmed, ...scheduled], splitScheduled: true, limit: 20, today } })
    const block = toConfirm(wrapper)
    expect(block.text()).toContain('A confirmar (2)')
    expect(block.text()).toContain('+' + brl(2500))
    expect(block.text()).toContain('−' + brl(700))
    const pending = block.findAll('li[id^="tx-"]')
    expect(pending.map((r) => r.text().includes('Salário'))).toEqual([true, false])
    // Each one can be confirmed right there
    expect(block.findAll('button[aria-label^="Recebi"], button[aria-label^="Paguei"]')).toHaveLength(2)
    // Below: only what already happened, latest first, up to the limit
    expect(rows(wrapper)).toHaveLength(22)
    expect(rows(wrapper)[2]!.text()).toContain('Item 25')
  })

  it('shows the first pending items and the rest with "Ver todas"', async () => {
    const many = Array.from({ length: 5 }, (_, i) => tx(`2026-10-2${7 + (i % 3)}`, { status: 'pending' }))
    const wrapper = mount(TransactionList, { props: { transactions: [...confirmed.slice(0, 2), ...many], splitScheduled: true, today } })
    expect(toConfirm(wrapper).findAll('li[id^="tx-"]')).toHaveLength(3)
    const all = wrapper.findAll('button').find((b) => b.text().startsWith('Ver todas'))!
    expect(all.text()).toBe('Ver todas (5)')
    await all.trigger('click')
    expect(toConfirm(wrapper).findAll('li[id^="tx-"]')).toHaveLength(5)
  })

  it('lists every pending item under the "A confirmar" filter', () => {
    const many = Array.from({ length: 5 }, (_, i) => tx(`2026-10-2${7 + (i % 3)}`, { status: 'pending' }))
    const wrapper = mount(TransactionList, { props: { transactions: many, splitScheduled: true, onlyPending: true, today } })
    expect(toConfirm(wrapper).findAll('li[id^="tx-"]')).toHaveLength(5)
    expect(wrapper.text()).not.toContain('Nada lançado')
  })

  it('shows the rest with "Ver mais"', async () => {
    const wrapper = mount(TransactionList, { props: { transactions: confirmed, splitScheduled: true, limit: 20, today } })
    const more = wrapper.findAll('button').find((b) => b.text().startsWith('Ver mais'))!
    expect(more.text()).toBe('Ver mais (5)')
    await more.trigger('click')
    expect(rows(wrapper)).toHaveLength(25)
    expect(wrapper.findAll('button').some((b) => b.text().startsWith('Ver mais'))).toBe(false)
  })

  it('splits each day into what came in and what went out', () => {
    const day = [tx('2026-10-21', { type: 'income', amount: 90 }), tx('2026-10-21', { amount: 27 }), tx('2026-10-21', { type: 'transfer', amount: 81 })]
    const wrapper = mount(TransactionList, { props: { transactions: day, splitScheduled: true, today } })
    const header = wrapper.get('div.justify-between.pt-3')
    expect(header.text()).toMatch(/21 de out/i)
    expect(header.text()).toContain('+' + brl(90))
    expect(header.text()).toContain('−' + brl(27))
    expect(header.text()).not.toContain('81,00')
  })

  it('lists every match, unsplit and unlimited, while a narrowing filter is on', () => {
    const wrapper = mount(TransactionList, { props: { transactions: [...confirmed, ...scheduled], splitScheduled: true, limit: 20, showAll: true, today } })
    expect(wrapper.find('section[aria-labelledby="tx-to-confirm"]').exists()).toBe(false)
    expect(rows(wrapper)).toHaveLength(27)
  })
})
