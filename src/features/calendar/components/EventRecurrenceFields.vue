<script setup lang="ts">
import { computed } from 'vue'
import { DatePicker } from '@ui/date-picker'
import { formatDate } from '@/utils/date'
import { addDaysToKey, weekdayOfKey } from '../utils/calendarHelpers'
import {
  MAX_COUNT,
  MAX_INTERVAL,
  type RecurrenceDraft,
  type RecurrenceEnd,
  type RecurrenceFreq,
} from '../utils/recurrence'

/** "Repetir" in the event form: how often, on which weekdays and until when. Only edits the draft. */
const props = defineProps<{
  modelValue: RecurrenceDraft
  /** YYYY-MM-DD the event starts on */
  startDate: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: RecurrenceDraft] }>()

const FREQS: { id: RecurrenceFreq; label: string }[] = [
  { id: 'none', label: 'Não repete' },
  { id: 'daily', label: 'Todo dia' },
  { id: 'weekly', label: 'Toda semana' },
  { id: 'monthly', label: 'Todo mês' },
  { id: 'yearly', label: 'Todo ano' },
]
const ENDS: { id: RecurrenceEnd; label: string }[] = [
  { id: 'never', label: 'Nunca' },
  { id: 'until', label: 'Em uma data' },
  { id: 'count', label: 'Após N vezes' },
]
const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WEEKDAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const UNITS: Record<Exclude<RecurrenceFreq, 'none'>, [string, string]> = {
  daily: ['dia', 'dias'],
  weekly: ['semana', 'semanas'],
  monthly: ['mês', 'meses'],
  yearly: ['ano', 'anos'],
}

const pill = (active: boolean) =>
  active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'

function update(patch: Partial<RecurrenceDraft>) {
  emit('update:modelValue', { ...props.modelValue, ...patch })
}

function toggleDay(day: number) {
  const days = props.modelValue.days.includes(day)
    ? props.modelValue.days.filter((d) => d !== day)
    : [...props.modelValue.days, day].sort((a, b) => a - b)
  if (days.length) update({ days })
}

function setEnd(end: RecurrenceEnd) {
  const until = end === 'until' ? (props.modelValue.until ?? addDaysToKey(props.startDate, 30)) : props.modelValue.until
  update({ end, until })
}

/** Number typed by the user, kept between 1 and the limit the backend accepts */
function setNumber(field: 'interval' | 'count', input: HTMLInputElement, max: number) {
  const n = Math.min(Math.max(parseInt(input.value.replace(/\D/g, ''), 10) || 1, 1), max)
  input.value = String(n)
  update({ [field]: n })
}

const unit = computed(() => {
  const { freq, interval } = props.modelValue
  return freq === 'none' ? '' : UNITS[freq][interval === 1 ? 0 : 1]
})

/** The chosen weekdays leave the start date out: say when the first one really is. */
const firstDay = computed(() => {
  const { freq, days } = props.modelValue
  if (freq !== 'weekly' || !days.length || days.includes(weekdayOfKey(props.startDate))) return null
  let key = props.startDate
  while (!days.includes(weekdayOfKey(key))) key = addDaysToKey(key, 1)
  return formatDate(key, { weekday: 'long', day: 'numeric', month: 'long' })
})
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Repetir">
      <button
        v-for="option in FREQS"
        :key="option.id"
        type="button"
        :aria-pressed="modelValue.freq === option.id"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="pill(modelValue.freq === option.id)"
        @click="update({ freq: option.id })"
      >{{ option.label }}</button>
    </div>

    <template v-if="modelValue.freq !== 'none'">
      <div v-if="modelValue.freq === 'weekly'">
        <div class="grid grid-cols-7 gap-1" role="group" aria-label="Dias da semana">
          <button
            v-for="(label, day) in WEEKDAYS"
            :key="day"
            type="button"
            :aria-pressed="modelValue.days.includes(day)"
            :aria-label="WEEKDAY_NAMES[day]"
            class="h-9 rounded-md text-[12px] font-medium transition-colors"
            :class="pill(modelValue.days.includes(day))"
            @click="toggleDay(day)"
          >{{ label }}</button>
        </div>
        <p v-if="firstDay" class="mt-1.5 text-[11px] text-muted-foreground">O primeiro será {{ firstDay }}.</p>
      </div>

      <label class="flex items-center gap-2 text-[13px] text-muted-foreground">
        A cada
        <input
          :value="modelValue.interval"
          type="text"
          inputmode="numeric"
          class="w-16 h-10 rounded-lg bg-card px-2 text-[14px] text-foreground text-center tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary"
          @change="setNumber('interval', $event.target as HTMLInputElement, MAX_INTERVAL)"
        />
        {{ unit }}
      </label>

      <div>
        <p class="text-[11px] font-medium uppercase tracking-widest text-muted-foreground mb-2">Termina</p>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Termina">
          <button
            v-for="option in ENDS"
            :key="option.id"
            type="button"
            :aria-pressed="modelValue.end === option.id"
            class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
            :class="pill(modelValue.end === option.id)"
            @click="setEnd(option.id)"
          >{{ option.label }}</button>
        </div>
        <DatePicker
          v-if="modelValue.end === 'until'"
          :model-value="modelValue.until"
          placeholder="Último dia"
          class="mt-2"
          @update:model-value="update({ until: $event })"
        />
        <label
          v-else-if="modelValue.end === 'count'"
          class="mt-2 flex items-center gap-2 text-[13px] text-muted-foreground"
        >
          Após
          <input
            :value="modelValue.count"
            type="text"
            inputmode="numeric"
            class="w-16 h-10 rounded-lg bg-card px-2 text-[14px] text-foreground text-center tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary"
            @change="setNumber('count', $event.target as HTMLInputElement, MAX_COUNT)"
          />
          {{ modelValue.count === 1 ? 'vez' : 'vezes' }}
        </label>
      </div>
    </template>
  </div>
</template>
