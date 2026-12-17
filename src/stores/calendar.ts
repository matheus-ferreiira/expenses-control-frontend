import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { calendarApi } from '@/services/api/calendar'
import { toDateKey } from '@/features/calendar/utils/calendarHelpers'
import type {
  CalendarEvent,
  CalendarEventRecord,
  CalendarScopeTarget,
  CreateCalendarEventPayload,
  UpdateCalendarEventPayload,
} from '@/types/calendar'

/** Windows kept after a change (refetched); older ones are dropped and load again when visited. */
const KEEP_AFTER_CHANGE = 3

export const useCalendarStore = defineStore('calendar', () => {
  // Occurrences per fetched window ("YYYY-MM-DD_YYYY-MM-DD", user-local days). A repeating event
  // appears once per repetition, so a change to a series refetches instead of patching items.
  const windows = ref<Record<string, CalendarEvent[]>>({})
  const recent: string[] = []
  const upcoming = ref<CalendarEvent[]>([])
  const pendingLoads = ref(0)
  const loading = computed(() => pendingLoads.value > 0)
  const error = ref<string | null>(null)

  const events = computed<CalendarEvent[]>(() => {
    const byId = new Map<string, CalendarEvent>()
    for (const list of Object.values(windows.value)) {
      for (const ev of list) byId.set(ev.id, ev)
    }
    return [...byId.values()].sort((a, b) => a.start_date.localeCompare(b.start_date))
  })

  function touch(key: string) {
    const i = recent.indexOf(key)
    if (i !== -1) recent.splice(i, 1)
    recent.push(key)
  }

  /** Loads the occurrences of the user-local days [start, end] (YYYY-MM-DD), once per window. */
  async function fetchRange(start: string, end: string) {
    const key = `${start}_${end}`
    touch(key)
    if (windows.value[key]) return
    pendingLoads.value++
    error.value = null
    try {
      const fetched = await calendarApi.list({ start_date: start, end_date: end })
      windows.value = { ...windows.value, [key]: fetched }
    } catch {
      error.value = 'Erro ao carregar eventos'
    } finally {
      pendingLoads.value--
    }
  }

  async function fetchForMonth(year: number, month: number) {
    await fetchRange(toDateKey(new Date(year, month, 1)), toDateKey(new Date(year, month + 1, 0)))
  }

  /** After a change: refetch the windows in use (without blanking the screen), drop the rest. */
  async function refresh() {
    const keys = recent.slice(-KEEP_AFTER_CHANGE)
    recent.splice(0, recent.length, ...keys)
    const results = await Promise.allSettled(
      keys.map(async (key) => {
        const [start = '', end = ''] = key.split('_')
        return [key, await calendarApi.list({ start_date: start, end_date: end })] as const
      }),
    )
    const next: Record<string, CalendarEvent[]> = {}
    for (const r of results) {
      if (r.status === 'fulfilled') next[r.value[0]] = r.value[1]
    }
    windows.value = next
    if (upcoming.value.length) void fetchUpcoming()
  }

  async function fetchUpcoming(days?: number) {
    try {
      upcoming.value = await calendarApi.upcoming(days)
    } catch {
      error.value = 'Erro ao carregar próximos eventos'
    }
  }

  async function createEvent(payload: CreateCalendarEventPayload): Promise<CalendarEventRecord> {
    try {
      const event = await calendarApi.create(payload)
      await refresh()
      return event
    } catch (e: unknown) {
      error.value = 'Erro ao criar evento'
      throw e
    }
  }

  /**
   * `eventId` is the stored event (`occurrence.event_id`). For a repetition pass the target:
   * `{ scope: 'occurrence', occurrence_date }` turns only that day into its own event.
   */
  async function updateEvent(
    eventId: string,
    payload: UpdateCalendarEventPayload,
    target?: CalendarScopeTarget,
  ): Promise<CalendarEventRecord> {
    try {
      const updated = await calendarApi.update(eventId, payload, target)
      await refresh()
      return updated
    } catch (e: unknown) {
      error.value = 'Erro ao atualizar evento'
      throw e
    }
  }

  /** Removes the event (whole series), or only one repetition with `{ scope: 'occurrence', ... }`. */
  async function deleteEvent(eventId: string, target?: CalendarScopeTarget) {
    const previous = windows.value
    const gone = (ev: CalendarEvent) =>
      target?.scope === 'occurrence'
        ? ev.event_id === eventId && ev.occurrence_date === target.occurrence_date
        : ev.event_id === eventId
    windows.value = Object.fromEntries(
      Object.entries(previous).map(([key, list]) => [key, list.filter((ev) => !gone(ev))]),
    )
    try {
      await calendarApi.delete(eventId, target)
      await refresh()
    } catch (e: unknown) {
      windows.value = previous
      error.value = 'Erro ao excluir evento'
      throw e
    }
  }

  return {
    events,
    upcoming,
    loading,
    error,
    fetchRange,
    fetchForMonth,
    fetchUpcoming,
    refresh,
    createEvent,
    updateEvent,
    deleteEvent,
  }
})
