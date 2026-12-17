<script setup lang="ts">
import { computed } from 'vue'
import { formatEstimate } from '../utils/taskHelpers'

/** Quanto tempo a tarefa deve levar, em minutos. */
const props = defineProps<{ modelValue: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const PRESETS = [15, 30, 60, 120]
/** Valor que não está nos atalhos aparece no campo */
const custom = computed(() => (props.modelValue && !PRESETS.includes(props.modelValue) ? props.modelValue : ''))

function setCustom(raw: string) {
  const minutes = parseInt(raw.replace(/\D/g, ''), 10)
  if (minutes > 0) emit('update:modelValue', Math.min(minutes, 1440))
  else if (custom.value) emit('update:modelValue', null)
}

const pillClass = (active: boolean) =>
  active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-1.5" role="group" aria-label="Tempo estimado">
      <button
        type="button"
        :aria-pressed="modelValue === null"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="pillClass(modelValue === null)"
        @click="emit('update:modelValue', null)"
      >Sem estimativa</button>
      <button
        v-for="minutes in PRESETS"
        :key="minutes"
        type="button"
        :aria-pressed="modelValue === minutes"
        class="h-8 px-3 rounded-full text-[12px] font-medium transition-colors"
        :class="pillClass(modelValue === minutes)"
        @click="emit('update:modelValue', minutes)"
      >{{ formatEstimate(minutes) }}</button>
    </div>
    <label class="flex items-center gap-2 text-[13px] text-muted-foreground">
      Outro
      <input
        :value="custom"
        type="text"
        inputmode="numeric"
        maxlength="4"
        class="w-20 h-10 rounded-lg bg-muted px-3 text-[14px] text-foreground text-center tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary"
        @change="setCustom(($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="setCustom(($event.target as HTMLInputElement).value)"
      />
      minutos
    </label>
  </div>
</template>
