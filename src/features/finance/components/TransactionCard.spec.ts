import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TransactionCard from './TransactionCard.vue'
import { formatCurrency as brl } from '@/utils/currency'
import type { BankAccount, CreditCard, Transaction } from '@/types/finance'

const today = '2026-12-21'
const nubank = { id: 'a1', name: 'Nubank', type: 'checking' } as BankAccount
const caixa = { id: 'a2', name: 'Caixa', type: 'checking' } as BankAccount
const carteira = { id: 'a3', name: 'Carteira', type: 'wallet' } as BankAccount
const card = { id: 'c1', name: 'Nubank', closing_day: 11, due_day: 20 } as CreditCard

const tx = (overrides: Partial<Transaction>) =>
  ({
    id: 'x', type: 'expense', amount: 27, description: 'Almoço', transaction_date: '2026-12-21', status: 'confirmed',
    is_recurring: false, account_id: nubank.id, account: nubank, card_id: null, ...overrides,
  }) as Transaction

const row = (t: Transaction, extra: Record<string, unknown> = {}) => mount(TransactionCard, { props: { transaction: t, today, ...extra } })
const amount = (w: ReturnType<typeof row>) => w.get('span.tabular-nums')
const confirmButton = (w: ReturnType<typeof row>) => w.find('button[aria-label]')

describe('transaction row', () => {
  it('shows spending in red, paid, from the account', () => {
    const w = row(tx({ category: { id: 'k', name: 'Almoço' } as Transaction['category'] }))
    expect(amount(w).text()).toBe('−' + brl(27))
    expect(amount(w).classes()).toContain('text-destructive')
    expect(w.text()).toContain('Conta Nubank · Almoço')
    expect(w.text()).toContain('Pago')
    expect(confirmButton(w).exists()).toBe(false)
  })

  it('shows income in green, received; a wallet keeps its own name', () => {
    const w = row(tx({ type: 'income', amount: 90, description: 'Vale-refeição', account: carteira, account_id: carteira.id }))
    expect(amount(w).text()).toBe('+' + brl(90))
    expect(amount(w).classes()).toContain('text-success')
    expect(w.text()).toContain('Carteira · Sem categoria')
    expect(w.text()).toContain('Recebido')
  })

  it('shows a card purchase with the bill it falls in, never as paid', () => {
    const w = row(tx({ description: 'Twitch', amount: 9.9, account: undefined, account_id: null, card_id: card.id, card, card_cycle: '2027-01' }))
    expect(w.text()).toContain('Cartão Nubank')
    expect(w.text()).toContain('Fatura de jan')
    expect(w.text()).not.toContain('Pago')
    expect(confirmButton(w).exists()).toBe(false)
    // Inside the bill itself the bill is not repeated
    expect(row(w.props('transaction'), { inStatement: true }).text()).not.toContain('Fatura de jan')
  })

  it('shows a transfer in grey, from → to', () => {
    const w = row(tx({ type: 'transfer', amount: 81, description: 'Venda no PKM', account: caixa, account_id: caixa.id, destination_account: nubank }))
    expect(amount(w).text()).toBe(brl(81))
    expect(amount(w).classes()).toContain('text-muted-foreground')
    expect(w.text()).toContain('Caixa → Nubank')
    expect(w.text()).toContain('Transferência')
  })

  it('shows what is still to pay or receive, with "Paguei / Recebi" right there', async () => {
    const rent = row(tx({ status: 'pending', amount: 700, description: 'Aluguel', transaction_date: '2026-12-30', is_recurring: true }))
    expect(rent.text()).toContain('A pagar · 30/12')
    expect(rent.text()).toContain('Fixa')
    expect(confirmButton(rent).attributes('aria-label')).toBe('Paguei: Aluguel')
    await confirmButton(rent).trigger('click')
    expect(rent.emitted('confirm')).toHaveLength(1)
    expect(rent.emitted('select')).toBeUndefined()

    const salary = row(tx({ status: 'pending', type: 'income', amount: 2500, description: 'Salário', transaction_date: today }))
    expect(salary.text()).toContain('A receber · hoje')
    expect(confirmButton(salary).attributes('aria-label')).toBe('Recebi: Salário')
  })

  it('flags what is overdue in red', () => {
    const w = row(tx({ status: 'pending', transaction_date: '2026-12-19', description: 'Internet' }))
    expect(w.text()).toContain('Atrasada · 2 dias')
    expect(w.get('span.text-destructive.text-\\[11px\\]').text()).toContain('Atrasada')
  })
})
