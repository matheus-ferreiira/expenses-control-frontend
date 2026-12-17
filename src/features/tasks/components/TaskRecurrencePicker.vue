<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'
import type { RecurrenceType } from '@/types/tasks'
import {
  RECURRENCE_LABELS,
  WEEKDAY_SHORT,
  unitLabel,
  type RecurrenceDraft,
  type RecurrenceUnit,
} from '../utils/taskHelpers'

/**
 * Escolha da repetição (usada ao criar e no detalhe). Só edita o rascunho:
 * quem usa decide quando salvar.
 */
const props = defineProps<{ modelValue: RecurrenceDraft }>()
const emit = defineEmits<{ 'update:modelValue': [value: RecurrenceDraft] }>()

const TYPES: RecurrenceType[] = ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'custom']
const UNITS: RecurrenceUnit[] = ['days', 'weeks', 'months', 'years']

function update(patch: Partial<RecurrenceDraft>) {
  emit('update:modelValue', { ...props.modelValue, ...patch })
}

function toggleDay(day: number) {
  const days = props.modelValue.days.includes(day)
    ? props.modelValue.days.filter((d) => d !== day)
    : [...props.modelValue.days, day]
  update({ days })
}

function setInterval(raw: string) {
  const n = parseInt(raw.replace(/\D/g, ''), 10)
  update({ interval: Number.isFinite(n) && n > 0 ? Math.min(n, 365) : 1 })
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Repetir">
      <button
        v-for="type in TYPES"
        :key="type"
        type="button"
        :aria-pressed="modelValue.type === type"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="modelValue.type === type
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:text-foreground'"
        @click="update({ type })"
      >{{ RECURRENCE_LABELS[type] }}</button>
    </div>

    <!-- Semanal: dias da semana -->
    <div v-if="modelValue.type === 'weekly'">
      <p class="text-[11px] text-muted-foreground mb-1.5">
        Em quais dias? Sem escolher, repete no mesmo dia da semana.
      </p>
      <div class="grid grid-cols-7 gap-1" role="group" aria-label="Dias da semana">
        <button
          v-for="(day, idx) in WEEKDAY_SHORT"
          :key="idx"
          type="button"
          :aria-pressed="modelValue.days.includes(idx)"
          class="h-9 rounded-md text-[12px] font-medium transition-colors"
          :class="modelValue.days.includes(idx)
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'bg-muted text-muted-foreground hover:text-foreground'"
          @click="toggleDay(idx)"
        >{{ day }}</button>
      </div>
    </div>

    <!-- Personalizado: a cada N unidades -->
    <div v-if="modelValue.type === 'custom'" class="flex items-center gap-2">
      <span class="text-[13px] text-muted-foreground shrink-0">A cada</span>
      <input
        :value="modelValue.interval"
        type="text"
        inputmode="numeric"
        aria-label="Intervalo"
        class="w-16 h-10 rounded-lg bg-muted px-2 text-[14px] text-foreground text-center outline-none focus-visible:ring-2 focus-visible:ring-primary"
        @change="setInterval(($event.target as HTMLInputElement).value)"
      />
      <div class="relative flex-1">
        <select
          :value="modelValue.unit"
          aria-label="Unidade"
          class="w-full h-10 rounded-lg bg-muted px-3 text-[14px] text-foreground outline-none appearance-none cursor-pointer focus-visible:ring-2 focus-visible:ring-primary"
          @change="update({ unit: ($event.target as HTMLSelectElement).value as RecurrenceUnit })"
        >
          <option v-for="u in UNITS" :key="u" :value="u">{{ unitLabel(u, modelValue.interval) }}</option>
        </select>
        <ChevronDown
          :size="12"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
      </div>
    </div>
  </div>
</template>
