<script setup lang="ts">
import { computed } from 'vue'

/**
 * Um dia do hábito, na lista e no calendário: verde = feito, cinza = era para fazer, sem fundo = livre. O
 * contorno verde é o de hoje, só quando o hábito pede hoje.
 */
const props = defineProps<{
  /** Letra do dia da semana ou número do dia */
  text: string | number
  /** Nome acessível, ex.: "Ler: terça-feira, 15 de dezembro" */
  label: string
  done: boolean
  /** O hábito pede este dia */
  due: boolean
  today: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{ toggle: [] }>()

const tone = computed(() => {
  if (props.done) return 'bg-primary text-primary-foreground font-semibold'
  if (props.disabled) return 'text-muted-foreground opacity-40'
  if (props.today) return props.due ? 'bg-muted text-foreground font-semibold ring-2 ring-inset ring-primary' : 'text-primary font-semibold'
  return props.due ? 'bg-muted text-muted-foreground' : 'text-muted-foreground'
})
</script>

<template>
  <button
    type="button"
    class="h-10 w-full grid place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    :aria-label="label"
    :aria-pressed="done"
    :disabled="disabled"
    @click="emit('toggle')"
  >
    <span class="size-8 grid place-items-center rounded-full text-[12px] tabular-nums transition-colors" :class="tone">
      {{ text }}
    </span>
  </button>
</template>
