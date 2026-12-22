import { describe, it, expect } from 'vitest'
import { formatDayMonth, groupTransactionsByDate, daysUntil, statementStatusInfo, cycleLabel, withForecastCategories, yearMonthRows } from './financeHelpers'
import type { CategoryBreakdownItem, Transaction } from '@/types/finance'

describe('recovered transactions', () => {
  it('uses personal economic amounts and never infers balances from a partial page', () => {
    const transactions = [
      { id: 'lunch', transaction_date: '2026-10-13', type: 'expense', amount: 83, status: 'confirmed', economic_effect: { income: 0, expense: 2075 } },
      { id: 'repayment', transaction_date: '2026-10-13', type: 'income', amount: 62.25, status: 'confirmed', economic_effect: { income: 0, expense: 0 } },
      { id: 'forecast', transaction_date: '2026-10-13', type: 'expense', amount: 100, status: 'pending' },
    ] as Transaction[]
    const groups = groupTransactionsByDate(transactions, 220.96)
    expect(groups[0]?.income).toBe(0)
    expect(groups[0]?.expenses).toBe(20.75)
    expect(groups[0]?.endBalance).toBeUndefined()
  })
})

describe('formatDayMonth', () => {
  it('formats an ISO date as "day month-abbr"', () => {
    expect(formatDayMonth('2026-07-13')).toBe('13 jul')
  })
})

describe('statementStatusInfo', () => {
  const october = { closing_on: '2026-10-13', due_on: '2026-10-20' }

  it('says a closed statement is still due, never "venceu", before the due date', () => {
    expect(statementStatusInfo({ ...october, status: 'closed' }, '2026-10-15')).toEqual({ label: 'Fechada · vence em 5 dias (20 out)', tone: 'warn' })
    expect(statementStatusInfo({ ...october, status: 'closed' }, '2026-10-20').label).toBe('Fechada · vence hoje')
  })

  it('labels overdue, paid, historical and open statements', () => {
    expect(statementStatusInfo({ ...october, status: 'overdue' }, '2026-10-21')).toEqual({ label: 'Venceu em 20 out', tone: 'danger' })
    expect(statementStatusInfo({ ...october, status: 'paid' }).label).toBe('Paga')
    expect(statementStatusInfo({ ...october, status: 'historical' }).label).toBe('Quitada (histórico)')
    expect(statementStatusInfo({ closing_on: '2026-11-13', due_on: '2026-11-20', status: 'open' }).label).toBe('Aberta · fecha 13 nov')
  })

  it('counts calendar days and formats cycles', () => {
    expect(daysUntil('2026-11-01', '2026-10-30')).toBe(2)
    expect(daysUntil('2026-10-20', '2026-10-21')).toBe(-1)
    expect(cycleLabel('2026-10')).toBe('out/2026')
  })
})


describe('forecasts in the reports', () => {
  const cat = (id: string | null, total: number, count = 1): CategoryBreakdownItem =>
    ({ category_id: id, category: id ?? 'Sem categoria', color: '#888888', total, count, percentage: 0 })
  const happened = [{ ...cat('food', 90, 3), percentage: 100 }]
  const forecast = [cat('home', 700), cat('food', 30), cat(null, 20)]

  it('keeps the forecast apart in the current month, with categories that only have a forecast', () => {
    const rows = withForecastCategories(happened, forecast, 'current')
    expect(rows.map((r) => [r.category_id, r.total, r.pending, r.pending_count])).toEqual([
      ['home', 0, 700, 1],
      ['food', 90, 30, 1],
      [null, 0, 20, 1],
    ])
    expect(rows[1]!.percentage).toBe(100)
  })

  it('adds everything up in a future month and never counts forecasts in a closed one', () => {
    const future = withForecastCategories(happened, forecast, 'future')
    expect(future.map((r) => [r.category_id, r.total, r.pending, r.count])).toEqual([
      ['home', 700, 0, 1],
      ['food', 120, 0, 4],
      [null, 20, 0, 1],
    ])
    expect(future.map((r) => r.percentage)).toEqual([83.3, 14.3, 2.4])
    expect(withForecastCategories(happened, forecast, 'past')).toEqual([{ ...happened[0], pending: 0, pending_count: 0 }])
  })

  it('splits the year into what happened, what is forecast and what was left unconfirmed', () => {
    const month = (m: number, income: number, expenses: number, pi = 0, pe = 0, pc = 0) =>
      ({ month: m, income, expenses, saved: 0, balance: 0, pending_income: pi, pending_expenses: pe, pending_count: pc })
    const months = [month(10, 5000, 3000, 0, 150, 1), month(11, 5000, 3500), month(12, 90, 90, 2500, 700, 2)]
    const rows = yearMonthRows(months, 2026, 2026, 12)
    expect(rows.map((r) => [r.month, r.mode, r.forecastIncome, r.forecastExpenses, r.leftBehind, r.leftover, r.delta])).toEqual([
      [10, 'past', 0, 0, 1, 2000, null],
      [11, 'past', 0, 0, 0, 1500, 500],
      [12, 'current', 2500, 700, 0, 0, null],
    ])
    const next = yearMonthRows([month(1, 0, 0, 5600, 1647.66, 12), month(2, 0, 0)], 2027, 2026, 12)
    expect(next.map((r) => [r.mode, r.leftover, r.visible])).toEqual([['future', 3952.34, true], ['future', 0, false]])
  })
})
