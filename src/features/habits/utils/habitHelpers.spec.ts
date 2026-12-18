import { describe, expect, it } from 'vitest'
import type { Habit } from '@/types/habits'
import { bestStreak, canMark, isScheduledOn, lastSevenDays, periodLabel, ruleLabel, toHabitPayload } from './habitHelpers'

const rule = (over: Partial<Habit>) => ({ schedule: 'daily', target_days: [], target_frequency: 1, ...over }) as Habit

describe('frequência', () => {
  it('descreve a regra como se fala', () => {
    expect(ruleLabel(rule({}))).toBe('Todo dia')
    expect(ruleLabel(rule({ schedule: 'weekdays', target_days: [5, 1, 3] }))).toBe('Seg, Qua, Sex')
    expect(ruleLabel(rule({ schedule: 'weekdays', target_days: [1, 2, 3, 4, 5] }))).toBe('Seg a Sex')
    expect(ruleLabel(rule({ schedule: 'weekdays' }))).toBe('Escolha os dias')
    expect(ruleLabel(rule({ schedule: 'weekly', target_frequency: 3 }))).toBe('3x por semana')
    expect(ruleLabel(rule({ schedule: 'monthly' }))).toBe('1x por mês')
  })

  it('manda a regra inteira, sem sobra da anterior', () => {
    expect(toHabitPayload({ schedule: 'weekly', target_days: [1, 3], target_frequency: 3 })).toEqual({
      frequency_type: 'weekly', target_frequency: 3, target_days: [],
    })
    expect(toHabitPayload({ schedule: 'weekdays', target_days: [5, 1], target_frequency: 4 })).toEqual({
      frequency_type: 'custom', target_frequency: 1, target_days: [1, 5],
    })
  })

  it('só manda o que mudou, e null limpa', () => {
    expect(toHabitPayload({ description: null })).toEqual({ description: null })
    expect(toHabitPayload({ icon: null })).toEqual({ icon: null })
    expect(toHabitPayload({ start_date: '2026-12-01' })).toEqual({ start_date: '2026-12-01' })
  })

  it('mostra o andamento só de quem conta vezes', () => {
    expect(periodLabel(rule({ schedule: 'weekly', period_done: 1, period_target: 3 }))).toBe('1 de 3 nesta semana')
    expect(periodLabel(rule({ schedule: 'monthly', period_done: 0, period_target: 2 }))).toBe('0 de 2 neste mês')
    expect(periodLabel(rule({ period_done: 1, period_target: 1 }))).toBeNull()
  })
})

describe('dias', () => {
  it('a semana da lista termina hoje e atravessa a virada do mês', () => {
    expect(lastSevenDays('2026-12-03')).toEqual([
      '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03',
    ])
  })

  it('não marca o futuro nem antes do começo', () => {
    const habit = { start_date: '2026-12-10' }
    expect(canMark(habit, '2026-12-09', '2026-12-17')).toBe(false)
    expect(canMark(habit, '2026-12-10', '2026-12-17')).toBe(true)
    expect(canMark(habit, '2026-12-18', '2026-12-17')).toBe(false)
  })

  it('sabe quais dias o hábito pede', () => {
    const habit = rule({ schedule: 'weekdays', target_days: [4] })
    expect(isScheduledOn(habit, '2026-12-17')).toBe(true) // quinta
    expect(isScheduledOn(habit, '2026-12-18')).toBe(false)
    expect(isScheduledOn(rule({ schedule: 'weekly' }), '2026-12-18')).toBe(true)
  })
})

describe('sequência', () => {
  it('compara pelo tempo que dura, não pelo número', () => {
    const run = (current_streak: number, streak_unit: Habit['streak_unit']) => rule({ current_streak, streak_unit })
    expect(bestStreak([run(10, 'day'), run(3, 'week')])).toEqual({ count: 3, unit: 'week' })
    expect(bestStreak([run(0, 'day')])).toBeNull()
    expect(bestStreak([])).toBeNull()
  })
})
