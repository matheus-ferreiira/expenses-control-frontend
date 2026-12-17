import { computed, ref } from 'vue'
import { useCalendarStore } from '@/stores/calendar'
import { useToast } from '@/composables/useToast'
import type { CalendarEditScope, CalendarEvent, EventColor, UpdateCalendarEventPayload } from '@/types/calendar'
import {
  addMinutesToInput,
  minutesBetweenInputs,
  toZonedInput,
  weekdayOfKey,
  zonedInputToIso,
} from '../utils/calendarHelpers'
import {
  emptyRecurrence,
  recurrenceFromRule,
  recurrenceToRule,
  sameRecurrence,
  shiftWeekdays,
  type RecurrenceDraft,
} from '../utils/recurrence'
import { useUserTimeZone } from './useUserTimeZone'

const DEFAULT_TIME = '09:00'

export interface NewEventAt {
  /** YYYY-MM-DD; today when absent */
  date?: string
  /** HH:mm; the next full hour for today, 09:00 for another day */
  time?: string
}

const dateOf = (local: string) => local.slice(0, 10)
const timeOf = (local: string) => local.slice(11, 16)

/** What the backend says about the repetition (its messages are written for the user), or the fallback. */
function failureMessage(e: unknown, fallback: string): string {
  const errors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors
  return errors?.recurrence_rule?.[0] ?? errors?.occurrence_date?.[0] ?? errors?.scope?.[0] ?? fallback
}

/**
 * State of the event form. Dates and hours are the user's (profile timezone), as "YYYY-MM-DDTHH:mm".
 * For a repeating event the occurrence the user opened is being edited: `save('occurrence')` changes
 * only that day, `save('series')` changes every day of the series.
 */
export function useEventForm() {
  const store = useCalendarStore()
  const toast = useToast()
  const timeZone = useUserTimeZone()

  const open = ref(false)
  const submitting = ref(false)
  /** The occurrence being edited; null while creating */
  const event = ref<CalendarEvent | null>(null)

  const title = ref('')
  const start = ref(`2000-01-01T${DEFAULT_TIME}`)
  const end = ref('2000-01-01T10:00')
  const isAllDay = ref(false)
  const color = ref<EventColor>('blue')
  const location = ref('')
  const description = ref('')
  const recurrence = ref<RecurrenceDraft>(emptyRecurrence())

  // What the form opened with, to know what changed
  let opened = ''
  let openedStart = ''
  let openedRecurrence = emptyRecurrence()
  let daysTouched = false

  const startDate = computed(() => dateOf(start.value))
  const endDate = computed(() => dateOf(end.value))
  const startTime = computed(() => timeOf(start.value))
  const endTime = computed(() => timeOf(end.value))

  const isRecurring = computed(() => event.value?.is_recurring ?? false)

  /** The repetition itself was edited: that only makes sense for the whole series. */
  const recurrenceChanged = computed(() => {
    const before = {
      ...openedRecurrence,
      days: shiftWeekdays(openedRecurrence.days, dateOf(openedStart || start.value), startDate.value),
    }
    return !sameRecurrence(before, recurrence.value)
  })

  const problem = computed(() => {
    const invalid = isAllDay.value ? endDate.value < startDate.value : minutesBetweenInputs(start.value, end.value) <= 0
    if (invalid) return 'O fim precisa ser depois do início.'
    const { freq, end: ends, until } = recurrence.value
    if (freq !== 'none' && ends === 'until') {
      if (!until) return 'Escolha até quando o evento se repete.'
      // An existing series may end before the day on screen (that is how it is stopped)
      if (!isRecurring.value && until < startDate.value) return 'A repetição precisa terminar depois do início.'
    }
    return null
  })

  const canSave = computed(() => title.value.trim().length > 0 && problem.value === null && !submitting.value)

  function snapshot(): string {
    return JSON.stringify([
      title.value.trim(), start.value, end.value, isAllDay.value, color.value,
      location.value.trim(), description.value.trim(), recurrence.value,
    ])
  }

  function begin() {
    opened = snapshot()
    openedStart = start.value
    openedRecurrence = { ...recurrence.value, days: [...recurrence.value.days] }
    daysTouched = false
    open.value = true
  }

  function openCreate(at: NewEventAt = {}) {
    const now = toZonedInput(new Date(), timeZone.value)
    const date = at.date ?? dateOf(now)
    event.value = null
    title.value = ''
    start.value = at.time
      ? `${date}T${at.time}`
      : date === dateOf(now)
        ? addMinutesToInput(`${now.slice(0, 13)}:00`, 60)
        : `${date}T${DEFAULT_TIME}`
    end.value = addMinutesToInput(start.value, 60)
    isAllDay.value = false
    color.value = 'blue'
    location.value = ''
    description.value = ''
    recurrence.value = emptyRecurrence()
    begin()
  }

  function openEdit(occurrence: CalendarEvent) {
    event.value = occurrence
    title.value = occurrence.title
    isAllDay.value = occurrence.is_all_day
    // All-day events get sensible hours in case they are switched to "Com horário"
    start.value = occurrence.is_all_day
      ? `${occurrence.start_day}T${DEFAULT_TIME}`
      : toZonedInput(occurrence.start_date, timeZone.value)
    end.value = occurrence.is_all_day
      ? `${occurrence.end_day}T10:00`
      : toZonedInput(occurrence.end_date, timeZone.value)
    color.value = occurrence.color ?? 'blue'
    location.value = occurrence.location ?? ''
    description.value = occurrence.description ?? ''
    recurrence.value = recurrenceFromRule(occurrence.recurrence_rule, startDate.value)
    begin()
  }

  function close() {
    open.value = false
  }

  /** Moving the start carries the end along (same duration) and the weekday of the repetition. */
  function setStart(date: string | null, time: string) {
    if (!date || !time) return
    const duration = minutesBetweenInputs(start.value, end.value)
    const before = startDate.value
    start.value = `${date}T${time}`
    if (duration >= 0) end.value = addMinutesToInput(start.value, duration)
    if (!daysTouched && recurrence.value.days.length) {
      recurrence.value = { ...recurrence.value, days: shiftWeekdays(recurrence.value.days, before, date) }
    }
  }

  function setEnd(date: string | null, time: string) {
    if (date && time) end.value = `${date}T${time}`
  }

  function setRecurrence(draft: RecurrenceDraft) {
    if (draft.freq === 'weekly') {
      if (recurrence.value.freq !== 'weekly' && draft.days.length === 0) {
        draft = { ...draft, days: [weekdayOfKey(startDate.value)] }
      } else if (draft.days.join() !== recurrence.value.days.join()) {
        daysTouched = true
      }
    }
    recurrence.value = draft
  }

  function payload(): UpdateCalendarEventPayload & { title: string; start_date: string; end_date: string } {
    const unchangedRule = event.value && !recurrenceChanged.value && dateOf(openedStart) === startDate.value
    return {
      title: title.value.trim(),
      start_date: isAllDay.value ? startDate.value : zonedInputToIso(start.value, timeZone.value),
      end_date: isAllDay.value ? endDate.value : zonedInputToIso(end.value, timeZone.value),
      is_all_day: isAllDay.value,
      color: color.value,
      // null clears the field; leaving it out would keep the old text
      location: location.value.trim() || null,
      description: description.value.trim() || null,
      recurrence_rule: unchangedRule
        ? event.value!.recurrence_rule
        : recurrenceToRule(recurrence.value, startDate.value),
    }
  }

  async function run(action: () => Promise<unknown>, done: string, fallback: string): Promise<boolean> {
    if (submitting.value) return false
    submitting.value = true
    try {
      await action()
      toast.success(done)
      close()
      return true
    } catch (e) {
      toast.error(failureMessage(e, fallback))
      return false
    } finally {
      submitting.value = false
    }
  }

  function save(scope: CalendarEditScope = 'series'): Promise<boolean> {
    const current = event.value
    if (!current) return run(() => store.createEvent(payload()), 'Evento criado', 'Não deu para criar o evento')
    if (snapshot() === opened) {
      close()
      return Promise.resolve(true)
    }
    const { recurrence_rule, ...fields } = payload()
    if (!current.is_recurring) {
      return run(
        () => store.updateEvent(current.event_id, { ...fields, recurrence_rule }),
        'Evento atualizado',
        'Não deu para salvar o evento',
      )
    }
    const target = { scope, occurrence_date: current.occurrence_date }
    return run(
      () => store.updateEvent(current.event_id, scope === 'occurrence' ? fields : { ...fields, recurrence_rule }, target),
      scope === 'occurrence' ? 'Só este dia mudou' : 'Série atualizada',
      'Não deu para salvar o evento',
    )
  }

  function remove(scope: CalendarEditScope = 'series'): Promise<boolean> {
    const current = event.value
    if (!current) return Promise.resolve(false)
    const target = current.is_recurring && scope === 'occurrence'
      ? { scope, occurrence_date: current.occurrence_date }
      : undefined
    return run(
      () => store.deleteEvent(current.event_id, target),
      !current.is_recurring ? 'Evento excluído' : target ? 'Só este dia foi excluído' : 'Série excluída',
      'Não deu para excluir o evento',
    )
  }

  return {
    open,
    submitting,
    event,
    isRecurring,
    recurrenceChanged,
    problem,
    canSave,
    title,
    startDate,
    startTime,
    endDate,
    endTime,
    isAllDay,
    color,
    location,
    description,
    recurrence,
    isDirty: () => snapshot() !== opened,
    openCreate,
    openEdit,
    close,
    setStart,
    setEnd,
    setRecurrence,
    save,
    remove,
  }
}
