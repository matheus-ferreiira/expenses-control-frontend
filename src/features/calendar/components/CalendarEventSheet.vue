<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeft, Loader2, Trash2 } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@ui/sheet'
import { DatePicker } from '@ui/date-picker'
import { ConfirmDialog } from '@/components/shared'
import type { CalendarEditScope, CalendarEvent } from '@/types/calendar'
import { useEventForm, type NewEventAt } from '../composables/useEventForm'
import { EVENT_COLORS } from '../utils/calendarHelpers'
import EventRecurrenceFields from './EventRecurrenceFields.vue'
import EventScopeSheet from './EventScopeSheet.vue'

/** Create/edit an event. For a repeating one, saving and deleting ask "só este dia" or "toda a série". */
const {
  open, submitting, event, isRecurring, recurrenceChanged, problem, canSave,
  title, startDate, startTime, endDate, endTime, isAllDay, color, location, description, recurrence,
  isDirty, openCreate, openEdit, close, setStart, setEnd, setRecurrence, save, remove,
} = useEventForm()

const titleInput = ref<HTMLInputElement | null>(null)
const confirmOpen = ref(false)
const scopeMode = ref<'edit' | 'delete' | null>(null)
/** Kept apart from scopeMode so the sheet does not change text while it closes */
const scopeText = ref<'edit' | 'delete'>('edit')

/** The repetition changed: there is no "só este dia" for that, so the button says where it applies */
const wholeSeriesOnly = computed(() => isRecurring.value && recurrenceChanged.value)

const saveLabel = computed(() => {
  if (!event.value) return 'Criar evento'
  return wholeSeriesOnly.value ? 'Salvar toda a série' : 'Salvar'
})

function ask(mode: 'edit' | 'delete') {
  scopeText.value = mode
  scopeMode.value = mode
}

function onSave() {
  if (!canSave.value) return
  if (isRecurring.value && !recurrenceChanged.value && isDirty()) ask('edit')
  else void save('series')
}

function onDelete() {
  if (isRecurring.value) ask('delete')
  else confirmOpen.value = true
}

async function onScope(scope: CalendarEditScope) {
  await (scopeMode.value === 'delete' ? remove(scope) : save(scope))
  scopeMode.value = null
}

async function onConfirmDelete() {
  await remove()
  confirmOpen.value = false
}

/** Creating with a keyboard at hand starts at the title; on the phone that would cover half the form */
function onOpenAutoFocus(e: Event) {
  if (event.value || !window.matchMedia('(pointer: fine)').matches) return
  e.preventDefault()
  titleInput.value?.focus()
}

defineExpose({
  openCreate: (at?: NewEventAt) => openCreate(at),
  openEdit: (occurrence: CalendarEvent) => openEdit(occurrence),
})
</script>

<template>
  <Sheet :open="open" @update:open="(value) => !value && close()">
    <SheetContent
      side="bottom"
      class="rounded-t-2xl border-t-2 border-primary bg-background p-0 max-w-lg mx-auto max-h-[92dvh] flex flex-col [&>button]:hidden"
      @open-auto-focus="onOpenAutoFocus"
    >
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border shrink-0" />

      <div class="flex items-center gap-2 px-4 pt-3 pb-4 border-b border-border shrink-0">
        <button
          type="button"
          aria-label="Fechar"
          class="p-1.5 rounded-lg hover:bg-card text-muted-foreground transition-colors"
          @click="close"
        >
          <ArrowLeft :size="18" aria-hidden="true" />
        </button>
        <SheetTitle class="flex-1 text-[15px] font-semibold leading-none">
          {{ event ? 'Editar evento' : 'Novo evento' }}
        </SheetTitle>
        <SheetDescription class="sr-only">Título, data, horário e repetição do evento</SheetDescription>
        <button
          v-if="event"
          type="button"
          aria-label="Excluir evento"
          class="size-9 grid place-items-center rounded-lg hover:bg-card text-destructive transition-colors disabled:opacity-40"
          :disabled="submitting"
          @click="onDelete"
        >
          <Trash2 :size="16" aria-hidden="true" />
        </button>
      </div>

      <form id="event-form" class="flex-1 overflow-y-auto px-4 py-5 space-y-5" @submit.prevent="onSave">
        <div>
          <label for="event-title" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Título
          </label>
          <input
            id="event-title"
            ref="titleInput"
            v-model="title"
            type="text"
            maxlength="255"
            autocomplete="off"
            placeholder="Reunião, dentista, aniversário…"
            class="w-full h-11 rounded-lg bg-card px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <div class="space-y-3">
          <div class="flex gap-1 rounded-lg bg-card p-1" role="group" aria-label="Duração do evento">
            <button
              v-for="option in [{ allDay: false, label: 'Com horário' }, { allDay: true, label: 'Dia todo' }]"
              :key="option.label"
              type="button"
              :aria-pressed="isAllDay === option.allDay"
              class="flex-1 rounded-md px-3 py-2 text-[12px] font-medium transition-colors"
              :class="isAllDay === option.allDay ? 'bg-primary/15 text-primary font-semibold' : 'text-muted-foreground hover:text-foreground'"
              @click="isAllDay = option.allDay"
            >{{ option.label }}</button>
          </div>

          <div
            v-for="side in (['start', 'end'] as const)"
            :key="side"
            class="grid items-center gap-2"
            :class="isAllDay ? 'grid-cols-[44px_minmax(0,1fr)]' : 'grid-cols-[44px_minmax(0,1fr)_112px]'"
          >
            <span class="text-[12px] text-muted-foreground">{{ side === 'start' ? 'Início' : 'Fim' }}</span>
            <DatePicker
              :model-value="side === 'start' ? startDate : endDate"
              @update:model-value="side === 'start' ? setStart($event, startTime) : setEnd($event, endTime)"
            />
            <input
              v-if="!isAllDay"
              type="time"
              :value="side === 'start' ? startTime : endTime"
              :aria-label="side === 'start' ? 'Hora de início' : 'Hora de fim'"
              class="h-10 w-full rounded-lg bg-card px-3 text-[14px] text-foreground tabular-nums outline-none [color-scheme:dark] focus-visible:ring-2 focus-visible:ring-primary"
              @change="side === 'start'
                ? setStart(startDate, ($event.target as HTMLInputElement).value)
                : setEnd(endDate, ($event.target as HTMLInputElement).value)"
            />
          </div>
          <p v-if="problem" class="text-[12px] text-destructive" role="alert">{{ problem }}</p>
        </div>

        <div>
          <p class="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">Repetir</p>
          <EventRecurrenceFields :model-value="recurrence" :start-date="startDate" @update:model-value="setRecurrence" />
          <p v-if="isRecurring && recurrence.freq === 'none'" class="mt-2 text-[12px] text-warning">
            Só este dia fica na agenda. Os outros dias da série saem.
          </p>
        </div>

        <div>
          <label for="event-location" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Local
          </label>
          <input
            id="event-location"
            v-model="location"
            type="text"
            maxlength="255"
            autocomplete="off"
            placeholder="Opcional"
            class="w-full h-10 rounded-lg bg-card px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <div>
          <label for="event-description" class="block text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">
            Anotações
          </label>
          <textarea
            id="event-description"
            v-model="description"
            rows="3"
            placeholder="Opcional"
            class="w-full rounded-lg bg-card px-3 py-2.5 text-[14px] leading-relaxed text-foreground resize-none outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <div>
          <p class="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">Cor</p>
          <div class="flex flex-wrap gap-3" role="group" aria-label="Cor">
            <button
              v-for="option in EVENT_COLORS"
              :key="option.id"
              type="button"
              class="size-7 rounded-full transition-transform"
              :class="color === option.id && 'ring-2 ring-primary ring-offset-2 ring-offset-background'"
              :style="{ background: option.value }"
              :aria-label="option.label"
              :aria-pressed="color === option.id"
              @click="color = option.id"
            />
          </div>
        </div>
      </form>

      <div class="px-4 pt-3 pb-8 border-t border-border shrink-0 flex gap-2">
        <button
          type="button"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium bg-muted text-foreground"
          :disabled="submitting"
          @click="close"
        >
          Cancelar
        </button>
        <button
          type="submit"
          form="event-form"
          class="flex-1 h-11 rounded-lg text-[14px] font-medium flex items-center justify-center gap-2 bg-primary text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed"
          :disabled="!canSave"
        >
          <Loader2 v-if="submitting" :size="16" class="animate-spin" aria-hidden="true" />
          {{ saveLabel }}
        </button>
      </div>
    </SheetContent>
  </Sheet>

  <EventScopeSheet
    v-if="event"
    :open="scopeMode !== null"
    :mode="scopeText"
    :date="event.occurrence_date"
    :busy="submitting"
    @update:open="(value) => !value && (scopeMode = null)"
    @choose="onScope"
  />

  <ConfirmDialog
    :open="confirmOpen"
    :title="`Excluir “${event?.title ?? ''}”?`"
    description="O evento sai da agenda e não dá para desfazer."
    variant="destructive"
    confirm-label="Excluir"
    :loading="submitting"
    @update:open="confirmOpen = $event"
    @confirm="onConfirmDelete"
  />
</template>
