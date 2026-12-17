import { daysBetweenKeys, weekdayOfKey } from './calendarHelpers'

export type RecurrenceFreq = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
export type RecurrenceEnd = 'never' | 'until' | 'count'

/** Editable form of the RRULE subset the backend accepts (see RecurrenceRule.php). */
export interface RecurrenceDraft {
  freq: RecurrenceFreq
  interval: number
  /** 0 = Sunday … 6 = Saturday, ascending; only for weekly */
  days: number[]
  end: RecurrenceEnd
  /** YYYY-MM-DD, last day included */
  until: string | null
  count: number
}

export const MAX_INTERVAL = 366
export const MAX_COUNT = 1000

const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const FREQ_CODES: Record<Exclude<RecurrenceFreq, 'none'>, string> = {
  daily: 'DAILY',
  weekly: 'WEEKLY',
  monthly: 'MONTHLY',
  yearly: 'YEARLY',
}

export function emptyRecurrence(): RecurrenceDraft {
  return { freq: 'none', interval: 1, days: [], end: 'never', until: null, count: 10 }
}

const ascending = (days: number[]) => [...new Set(days)].sort((a, b) => a - b)

/** Stored rule → draft. A weekly rule without days repeats on the weekday of its start. */
export function recurrenceFromRule(rule: string | null, startKey: string): RecurrenceDraft {
  const draft = emptyRecurrence()
  if (!rule) return draft
  const parts = Object.fromEntries(
    rule.split(';').map((part) => {
      const [key = '', value = ''] = part.split('=')
      return [key.toUpperCase(), value]
    }),
  )
  const freq = (Object.keys(FREQ_CODES) as (keyof typeof FREQ_CODES)[]).find((f) => FREQ_CODES[f] === parts.FREQ)
  if (!freq) return draft
  draft.freq = freq
  draft.interval = Number(parts.INTERVAL) || 1
  if (freq === 'weekly') {
    const days = (parts.BYDAY ?? '').split(',').map((code) => WEEKDAY_CODES.indexOf(code)).filter((d) => d >= 0)
    draft.days = ascending(days.length ? days : [weekdayOfKey(startKey)])
  }
  if (parts.COUNT) {
    draft.end = 'count'
    draft.count = Number(parts.COUNT)
  } else if (parts.UNTIL) {
    draft.end = 'until'
    draft.until = parts.UNTIL.replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3')
  }
  return draft
}

export function recurrenceToRule(draft: RecurrenceDraft, startKey: string): string | null {
  if (draft.freq === 'none') return null
  const parts = [`FREQ=${FREQ_CODES[draft.freq]}`]
  if (draft.interval > 1) parts.push(`INTERVAL=${draft.interval}`)
  if (draft.end === 'count') parts.push(`COUNT=${draft.count}`)
  if (draft.end === 'until' && draft.until) parts.push(`UNTIL=${draft.until.replace(/-/g, '')}`)
  if (draft.freq === 'weekly') {
    const days = draft.days.length ? draft.days : [weekdayOfKey(startKey)]
    parts.push(`BYDAY=${ascending(days).map((d) => WEEKDAY_CODES[d]).join(',')}`)
  }
  return parts.join(';')
}

/** The weekdays after the event moves from one date to another ("toda terça" moved one day → "toda quarta"). */
export function shiftWeekdays(days: number[], fromKey: string, toKey: string): number[] {
  const shift = daysBetweenKeys(fromKey, toKey)
  return ascending(days.map((d) => (((d + shift) % 7) + 7) % 7))
}

export function sameRecurrence(a: RecurrenceDraft, b: RecurrenceDraft): boolean {
  const key = (d: RecurrenceDraft) =>
    d.freq === 'none'
      ? 'none'
      : [
          d.freq,
          d.interval,
          d.freq === 'weekly' ? ascending(d.days).join() : '',
          d.end,
          d.end === 'until' ? d.until : d.end === 'count' ? d.count : '',
        ].join('|')
  return key(a) === key(b)
}
