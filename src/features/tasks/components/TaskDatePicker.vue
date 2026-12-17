<script setup lang="ts">
import { computed } from 'vue'
import { DatePicker } from '@ui/date-picker'
import { today } from '@/utils/date'
import { dayFrom } from '../utils/taskHelpers'

/** Dia da tarefa: atalhos e calendário. */
defineProps<{
  modelValue: string | null
  /** Tarefa que se repete precisa de uma data: some o "Sem data" */
  required?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()

const shortcuts = computed(() => [
  { label: 'Hoje', date: today() },
  { label: 'Amanhã', date: dayFrom(1) },
  { label: 'Em 1 semana', date: dayFrom(7) },
])

const pillClass = (active: boolean) =>
  active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Data">
      <button
        v-for="shortcut in shortcuts"
        :key="shortcut.label"
        type="button"
        :aria-pressed="modelValue === shortcut.date"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="pillClass(modelValue === shortcut.date)"
        @click="emit('update:modelValue', shortcut.date)"
      >{{ shortcut.label }}</button>
      <button
        v-if="!required"
        type="button"
        :aria-pressed="modelValue === null"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="pillClass(modelValue === null)"
        @click="emit('update:modelValue', null)"
      >Sem data</button>
    </div>
    <DatePicker
      class="bg-muted"
      :model-value="modelValue ?? ''"
      @update:model-value="($event || !required) && emit('update:modelValue', $event || null)"
    />
  </div>
</template>
