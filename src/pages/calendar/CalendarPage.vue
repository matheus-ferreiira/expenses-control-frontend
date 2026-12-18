<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDocumentVisibility, useMediaQuery } from '@vueuse/core'
import { AlertCircle, Plus } from 'lucide-vue-next'
import { PageHeader } from '@/components/shared'
import { useToast } from '@/composables/useToast'
import { useCalendarNav } from '@/features/calendar/composables/useCalendarNav'
import { useCalendarGrid } from '@/features/calendar/composables/useCalendarGrid'
import { useUserTimeZone } from '@/features/calendar/composables/useUserTimeZone'
import type { NewEventAt } from '@/features/calendar/composables/useEventForm'
import {
  daysBetweenKeys,
  eventTouchesRange,
  shiftEventDates,
  toDateKey,
} from '@/features/calendar/utils/calendarHelpers'
import { useCalendarStore } from '@/stores/calendar'
import CalendarToolbar from '@/features/calendar/components/CalendarToolbar.vue'
import CalendarMonthGrid from '@/features/calendar/components/CalendarMonthGrid.vue'
import CalendarMonthCompact from '@/features/calendar/components/CalendarMonthCompact.vue'
import CalendarWeekGrid from '@/features/calendar/components/CalendarWeekGrid.vue'
import CalendarAgendaView from '@/features/calendar/components/CalendarAgendaView.vue'
import CalendarEventSheet from '@/features/calendar/components/CalendarEventSheet.vue'
import type { CalendarDay } from '@/types/calendar'

const store = useCalendarStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const timeZone = useUserTimeZone()
const nav = useCalendarNav(timeZone)
const { viewMode, today } = nav
const sheet = ref<InstanceType<typeof CalendarEventSheet> | null>(null)

// Same breakpoint as the sidebar: below it, the list is the starting view and there is no week grid
const desktop = useMediaQuery('(min-width: 1024px)')
nav.setView(desktop.value ? 'week' : 'agenda')
watch(desktop, (isDesktop) => {
  if (!isDesktop && viewMode.value === 'week') nav.setView('agenda')
})

const { weeks, range: monthRange } = useCalendarGrid(
  nav.currentYear,
  nav.currentMonth,
  computed(() => store.events),
  today,
)

// ── Loading: only the days on screen ──────────────────────────────────────────
const range = computed(() => {
  if (viewMode.value === 'month') return monthRange.value
  return viewMode.value === 'week' ? nav.weekRange.value : nav.listRange.value
})
const loaded = computed(() => store.hasRange(range.value.start, range.value.end))
const failed = computed(() => !loaded.value && !store.loading && store.error !== null)
const listed = computed(() =>
  store.events.filter((event) => eventTouchesRange(event, range.value.start, range.value.end)),
)

function load(revalidate = false) {
  return store.fetchRange(range.value.start, range.value.end, { revalidate })
}

// Something may have changed elsewhere (assistant, "+"): what is cached shows at once and is fetched again
const firstLoad = load(true)
watch(() => `${range.value.start}_${range.value.end}`, () => void load())

const visibility = useDocumentVisibility()
watch(visibility, (state) => {
  if (state === 'visible') void store.refresh()
})

// ── Creating and opening ──────────────────────────────────────────────────────
/** Day chosen in the phone's month; follows the month on screen */
const selectedDay = ref(today.value)
watch([nav.monthKey, today], ([month]) => {
  selectedDay.value = month === today.value.slice(0, 7) ? today.value : `${month}-01`
})

function create(at?: NewEventAt) {
  const fromMonth = viewMode.value === 'month' && !desktop.value
  sheet.value?.openCreate(at ?? (fromMonth ? { date: selectedDay.value } : undefined))
}

function createAtSlot(date: Date, hour: number) {
  create({ date: toDateKey(date), time: `${String(hour).padStart(2, '0')}:00` })
}

function showWeekOf(day: CalendarDay) {
  nav.goTo(day.key)
  nav.setView('week')
}

/** Hoje and the reminders link here with the event to open (/calendar?event=<occurrence id>) */
async function openLinkedEvent(loading: Promise<unknown> = firstLoad) {
  const id = route.query.event
  if (typeof id !== 'string') return
  await loading
  await router.replace({ query: {} })
  await nextTick()
  const event = store.events.find((e) => e.id === id)
  if (event) sheet.value?.openEdit(event)
  else if (loaded.value) toast.info('Esse evento não está mais na agenda')
}

// With the page already open (a reminder tapped while the app is open): the event is today's, so go to today first
watch(
  () => route.query.event,
  (id) => {
    if (typeof id !== 'string') return
    nav.goTo(today.value)
    void openLinkedEvent(nextTick().then(() => load()))
  },
)

// ── Dragging to another day (month, desktop) ──────────────────────────────────
/** A repeating event moves only on the day dragged; the series is changed in the form. */
async function moveEvent(eventId: string, fromDay: string, target: CalendarDay) {
  const event = store.events.find((e) => e.id === eventId)
  const days = daysBetweenKeys(fromDay, target.key)
  if (!event || days === 0) return
  try {
    await store.updateEvent(
      event.event_id,
      shiftEventDates(event, days, timeZone.value),
      event.is_recurring ? { scope: 'occurrence', occurrence_date: event.occurrence_date } : undefined,
    )
    if (event.is_recurring) toast.success('Só este dia mudou', 'Os outros dias da série continuam iguais.')
  } catch {
    toast.error('Não deu para mover o evento')
  }
}

// ── Keyboard ──────────────────────────────────────────────────────────────────
function onKeyDown(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const target = e.target as HTMLElement | null
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
  // With a sheet, dialog or picker open the keys belong to it
  if (document.querySelector('[role="dialog"]')) return
  if (e.key.toLowerCase() === 'n') {
    e.preventDefault()
    create()
  } else if (e.key === 'ArrowLeft') nav.prev()
  else if (e.key === 'ArrowRight') nav.next()
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  void openLinkedEvent()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <div class="px-4 md:px-6 py-4 md:py-8 flex flex-col" :class="viewMode !== 'agenda' && 'lg:h-dvh'">
    <PageHeader title="Agenda" subtitle="Seus eventos e compromissos." compact-mobile class="shrink-0 lg:!mb-5">
      <template #actions>
        <button
          type="button"
          class="hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-medium bg-primary text-primary-foreground hover:brightness-110 transition-colors"
          @click="create()"
        >
          <Plus :size="14" aria-hidden="true" />
          Novo evento
        </button>
      </template>
    </PageHeader>

    <div class="relative mb-3 shrink-0">
      <CalendarToolbar
        :month="nav.monthKey.value"
        :label="nav.periodLabel.value"
        :view-mode="viewMode"
        :is-current="nav.isCurrentPeriod.value"
        :desktop="desktop"
        @prev="nav.prev()"
        @next="nav.next()"
        @today="nav.goToday()"
        @select-month="nav.goToMonth($event)"
        @update:view-mode="nav.setView($event)"
      />
      <button
        type="button"
        aria-label="Novo evento"
        class="lg:hidden absolute right-0 top-1 size-9 grid place-items-center rounded-lg bg-primary text-primary-foreground"
        @click="create()"
      >
        <Plus :size="16" aria-hidden="true" />
      </button>
    </div>

    <div v-if="failed" class="bg-card rounded-lg p-4 flex items-start gap-3" role="alert">
      <AlertCircle :size="16" class="text-destructive shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <p class="text-[14px] font-medium">Não deu para carregar a agenda</p>
        <button type="button" class="mt-1 h-8 text-[12px] font-medium text-primary" @click="load()">
          Tentar novamente
        </button>
      </div>
    </div>

    <CalendarWeekGrid
      v-else-if="viewMode === 'week'"
      :week-days="nav.weekDays.value"
      :events="listed"
      :today="today"
      :time-zone="timeZone"
      :aria-busy="!loaded"
      @click-event="sheet?.openEdit($event)"
      @click-slot="createAtSlot"
    />

    <template v-else-if="viewMode === 'month'">
      <CalendarMonthGrid
        v-if="desktop"
        :weeks="weeks"
        :time-zone="timeZone"
        :aria-busy="!loaded"
        @click-day="create({ date: $event.key })"
        @click-more="showWeekOf"
        @click-event="sheet?.openEdit($event)"
        @drop-event="moveEvent"
      />
      <CalendarMonthCompact
        v-else
        v-model:selected="selectedDay"
        :weeks="weeks"
        :today="today"
        :time-zone="timeZone"
        :aria-busy="!loaded"
        @click-event="sheet?.openEdit($event)"
        @create="create({ date: $event })"
      />
    </template>

    <CalendarAgendaView
      v-else
      class="lg:max-w-3xl"
      :events="listed"
      :from="range.start"
      :today="today"
      :time-zone="timeZone"
      :loading="!loaded"
      @click-event="sheet?.openEdit($event)"
      @create="create()"
    />

    <CalendarEventSheet ref="sheet" />
  </div>
</template>
