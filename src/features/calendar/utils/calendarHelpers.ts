import type { CalendarEvent, EventColor } from '@/types/calendar'

export function startOfMonth(year: number, month: number): Date {
  return new Date(year, month, 1, 0, 0, 0, 0)
}

export function endOfMonth(year: number, month: number): Date {
  return new Date(year, month + 1, 0, 23, 59, 59, 999)
}

export function startOfWeek(date: Date, weekStartsOn = 0): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = (day - weekStartsOn + 7) % 7
  d.setDate(d.getDate() - diff)
  d.setHours(0, 0, 0, 0)
  return d
}

export function endOfWeek(date: Date, weekStartsOn = 0): Date {
  const start = startOfWeek(date, weekStartsOn)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  return end
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay()
  return day === 0 || day === 6
}

/** Same day n months away; the last day of the month when it is shorter (Jan 31 + 1 = Feb 28). */
export function addMonths(date: Date, months: number): Date {
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1)
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  first.setDate(Math.min(date.getDate(), lastDay))
  return first
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

export function formatWeekRange(start: Date, end: Date, locale = 'pt-BR'): string {
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
  const sameYear = start.getFullYear() === end.getFullYear()
  const startFmt = start.toLocaleDateString(locale, {
    day: '2-digit',
    month: sameMonth ? undefined : 'short',
    year: sameYear ? undefined : 'numeric',
  })
  const endFmt = end.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  return `${startFmt} – ${endFmt}`
}

/** YYYY-MM-DD of a calendar date (a Date that only carries year/month/day) */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** YYYY-MM-DD → calendar date */
export function dateFromKey(dateKey: string): Date {
  const [y = 1970, m = 1, d = 1] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// ── User timezone ────────────────────────────────────────────────────────────
// The agenda shows days and hours in the timezone of the user's profile (the same one the backend
// uses to expand repetitions), not in UTC and not necessarily in the browser's zone.

export const DEFAULT_TIME_ZONE = 'America/Sao_Paulo'

const partsFormatters = new Map<string, Intl.DateTimeFormat>()

function zonedParts(date: Date, timeZone: string) {
  let fmt = partsFormatters.get(timeZone)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    partsFormatters.set(timeZone, fmt)
  }
  const out: Record<string, number> = {}
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value)
  }
  return {
    year: out.year ?? 0,
    month: out.month ?? 1,
    day: out.day ?? 1,
    hour: out.hour ?? 0,
    minute: out.minute ?? 0,
    second: out.second ?? 0,
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/** YYYY-MM-DD of an instant in the timezone. */
export function zonedDateKey(value: Date | string, timeZone: string): string {
  const p = zonedParts(typeof value === 'string' ? new Date(value) : value, timeZone)
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`
}

/** Minutes since local midnight of an instant in the timezone. */
export function zonedMinutes(value: Date | string, timeZone: string): number {
  const p = zonedParts(typeof value === 'string' ? new Date(value) : value, timeZone)
  return p.hour * 60 + p.minute
}

/** "YYYY-MM-DDTHH:mm" (datetime-local input) of an instant in the timezone. */
export function toZonedInput(value: Date | string, timeZone: string): string {
  const p = zonedParts(typeof value === 'string' ? new Date(value) : value, timeZone)
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`
}

/** "YYYY-MM-DDTHH:mm" read in the timezone → ISO instant (UTC). */
export function zonedInputToIso(local: string, timeZone: string): string {
  const [datePart = '', timePart = '00:00'] = local.split('T')
  const [y = 0, m = 1, d = 1] = datePart.split('-').map(Number)
  const [hh = 0, mm = 0] = timePart.split(':').map(Number)
  const wall = Date.UTC(y, m - 1, d, hh, mm)
  const offsetAt = (ts: number) => {
    const p = zonedParts(new Date(ts), timeZone)
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ts
  }
  let ts = wall - offsetAt(wall)
  const second = offsetAt(ts)
  if (wall - second !== ts) ts = wall - second
  return new Date(ts).toISOString()
}

/** "HH:mm" of an instant in the timezone. */
export function formatZonedTime(value: Date | string, timeZone: string): string {
  const p = zonedParts(typeof value === 'string' ? new Date(value) : value, timeZone)
  return `${pad2(p.hour)}:${pad2(p.minute)}`
}

/** Weekday (0 = Sunday) of a YYYY-MM-DD date, independent of any timezone. */
export function weekdayOfKey(dateKey: string): number {
  const [y = 0, m = 1, d = 1] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** YYYY-MM-DD plus n days. */
export function addDaysToKey(dateKey: string, days: number): string {
  const [y = 0, m = 1, d = 1] = dateKey.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

/** Whole days from one YYYY-MM-DD to another. */
export function daysBetweenKeys(from: string, to: string): number {
  const toTs = (key: string) => {
    const [y = 0, m = 1, d = 1] = key.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toTs(to) - toTs(from)) / 86_400_000)
}

/** "YYYY-MM-DDTHH:mm" plus n minutes (wall clock, no timezone involved). */
export function addMinutesToInput(local: string, minutes: number): string {
  const [date = '', time = '00:00'] = local.split('T')
  const [hh = 0, mm = 0] = time.split(':').map(Number)
  const total = hh * 60 + mm + minutes
  const day = Math.floor(total / 1440)
  const rest = total - day * 1440
  return `${addDaysToKey(date, day)}T${pad2(Math.floor(rest / 60))}:${pad2(rest % 60)}`
}

/** Minutes from one "YYYY-MM-DDTHH:mm" to another. */
export function minutesBetweenInputs(from: string, to: string): number {
  const minutes = (local: string) => {
    const [hh = 0, mm = 0] = (local.split('T')[1] ?? '00:00').split(':').map(Number)
    return hh * 60 + mm
  }
  return daysBetweenKeys(from.slice(0, 10), to.slice(0, 10)) * 1440 + minutes(to) - minutes(from)
}

/** Does the occurrence cover this local day? Uses the backend's user-local `start_day`/`end_day`. */
export function eventCoversDay(event: { start_day: string; end_day: string }, dateKey: string): boolean {
  return eventTouchesRange(event, dateKey, dateKey)
}

/** Does the occurrence cover any day of [startKey, endKey]? */
export function eventTouchesRange(
  event: { start_day: string; end_day: string },
  startKey: string,
  endKey: string,
): boolean {
  return event.start_day <= endKey && event.end_day >= startKey
}

/** The occurrence's dates n days later (or earlier), at the same local time and with the same duration. */
export function shiftEventDates(
  event: Pick<CalendarEvent, 'is_all_day' | 'start_day' | 'end_day' | 'start_date' | 'end_date'>,
  days: number,
  timeZone: string,
): { start_date: string; end_date: string } {
  if (event.is_all_day) {
    return { start_date: addDaysToKey(event.start_day, days), end_date: addDaysToKey(event.end_day, days) }
  }
  const start = zonedInputToIso(addMinutesToInput(toZonedInput(event.start_date, timeZone), days * 1440), timeZone)
  const duration = new Date(event.end_date).getTime() - new Date(event.start_date).getTime()
  return { start_date: start, end_date: new Date(new Date(start).getTime() + duration).toISOString() }
}

// ── Event colors ─────────────────────────────────────────────────────────────

export const EVENT_COLORS: { id: EventColor; label: string; value: string }[] = [
  { id: 'blue', label: 'Azul', value: 'hsl(217 91% 60%)' },
  { id: 'green', label: 'Verde', value: 'hsl(142 71% 45%)' },
  { id: 'violet', label: 'Roxo', value: 'hsl(262 83% 66%)' },
  { id: 'yellow', label: 'Amarelo', value: 'hsl(38 92% 50%)' },
  { id: 'orange', label: 'Laranja', value: 'hsl(24 95% 53%)' },
  { id: 'red', label: 'Vermelho', value: 'hsl(0 72% 60%)' },
  { id: 'pink', label: 'Rosa', value: 'hsl(330 81% 60%)' },
  { id: 'slate', label: 'Cinza', value: 'hsl(215 16% 57%)' },
]

/** Solid color of an event (dot / side bar). Events created outside the picker may carry a hex color. */
export function eventColor(color: string | null | undefined): string {
  if (color && /^(#|hsl|rgb)/.test(color)) return color
  return EVENT_COLORS.find((c) => c.id === color)?.value ?? EVENT_COLORS[0]!.value
}
