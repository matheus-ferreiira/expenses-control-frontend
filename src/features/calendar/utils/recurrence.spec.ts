import { describe, expect, it } from 'vitest'
import { recurrenceFromRule, recurrenceToRule, sameRecurrence, shiftWeekdays } from './recurrence'
import { addMinutesToInput, addMonths, shiftEventDates, toDateKey } from './calendarHelpers'

const TUESDAY = '2026-12-22'

describe('repetition of an event', () => {
  it.each([
    'FREQ=DAILY',
    'FREQ=DAILY;INTERVAL=3;COUNT=5',
    'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE,FR',
    'FREQ=WEEKLY;UNTIL=20270131;BYDAY=TU',
    'FREQ=MONTHLY;COUNT=12',
    'FREQ=YEARLY',
  ])('reads and writes %s without losing anything', (rule) => {
    expect(recurrenceToRule(recurrenceFromRule(rule, TUESDAY), TUESDAY)).toBe(rule)
  })

  it('repeats on the weekday of the start when a weekly rule names none', () => {
    expect(recurrenceFromRule('FREQ=WEEKLY', TUESDAY).days).toEqual([2])
    expect(recurrenceToRule(recurrenceFromRule(null, TUESDAY), TUESDAY)).toBeNull()
  })

  it('carries the weekdays along when the event moves to another day', () => {
    expect(shiftWeekdays([1, 3, 6], '2026-12-21', '2026-12-22')).toEqual([0, 2, 4])
    expect(shiftWeekdays([0], '2026-12-20', '2026-12-19')).toEqual([6])
  })

  it('only counts as changed what the rule uses', () => {
    const daily = recurrenceFromRule('FREQ=DAILY', TUESDAY)
    expect(sameRecurrence(daily, { ...daily, count: 99, days: [1] })).toBe(true)
    expect(sameRecurrence(daily, { ...daily, interval: 2 })).toBe(false)
  })
})

describe('dates', () => {
  it('keeps the last day when the next month is shorter', () => {
    expect(toDateKey(addMonths(new Date(2027, 0, 31), 1))).toBe('2027-02-28')
    expect(toDateKey(addMonths(new Date(2026, 11, 31), -1))).toBe('2026-11-30')
  })

  it('crosses midnight in both directions', () => {
    expect(addMinutesToInput('2026-12-31T23:30', 60)).toBe('2027-01-01T00:30')
    expect(addMinutesToInput('2027-01-01T00:10', -20)).toBe('2026-12-31T23:50')
  })

  it('moves an event by days keeping local hour and duration', () => {
    const timed = {
      is_all_day: false, start_day: '2026-12-22', end_day: '2026-12-22',
      start_date: '2026-12-23T01:00:00Z', end_date: '2026-12-23T02:30:00Z',
    }
    expect(shiftEventDates(timed, -2, 'America/Sao_Paulo')).toEqual({
      start_date: '2026-12-21T01:00:00.000Z', end_date: '2026-12-21T02:30:00.000Z',
    })
    expect(shiftEventDates({ ...timed, is_all_day: true, end_day: '2026-12-24' }, 1, 'America/Sao_Paulo')).toEqual({
      start_date: '2026-12-23', end_date: '2026-12-25',
    })
  })
})
