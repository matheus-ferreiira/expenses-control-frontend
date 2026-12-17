import { formatDate } from '@/utils/date'
import { daysUntil } from '@/features/finance/utils/financeHelpers'

/** Bill due date in words, from the backend's days_until: "Vence hoje", "Venceu há 3 dias"… */
export function billDueLabel(daysUntilDue: number, dueOn: string): string {
  if (daysUntilDue === 0) return 'Vence hoje'
  if (daysUntilDue === 1) return 'Vence amanhã'
  if (daysUntilDue === -1) return 'Venceu ontem'
  if (daysUntilDue < 0) return `Venceu há ${-daysUntilDue} dias`
  return `Vence ${formatDate(dueOn, { weekday: 'short', day: '2-digit', month: 'short' })}`
}

/** Overdue task: "Era para ontem", "Era para 12 de nov." (+ the time it had) */
export function overdueLabel(dueDate: string, today: string, time: string | null): string {
  const base =
    daysUntil(dueDate, today) === -1
      ? 'Era para ontem'
      : `Era para ${formatDate(dueDate, { day: 'numeric', month: 'short' })}`
  return time ? `${base}, ${time}` : base
}

/** "Quinta-feira, 19 de novembro" for a Y-m-d date */
export function longDateTitle(date: string): string {
  const text = formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Same hues as the agenda's color picker (CalendarEventModal); events may also carry a hex color
const EVENT_COLORS: Record<string, string> = {
  blue: 'hsl(217 91% 60%)',
  green: 'hsl(142 71% 45%)',
  yellow: 'hsl(38 92% 50%)',
  red: 'hsl(0 63% 51%)',
  pink: 'hsl(330 81% 60%)',
  orange: 'hsl(24 95% 53%)',
  slate: 'hsl(215 16% 47%)',
  violet: 'hsl(262 83% 58%)',
}

export function eventColor(color: string | null): string {
  if (!color) return 'hsl(var(--muted-foreground))'
  if (color.startsWith('#') || color.startsWith('hsl') || color.startsWith('rgb')) return color
  return EVENT_COLORS[color] ?? 'hsl(var(--muted-foreground))'
}
