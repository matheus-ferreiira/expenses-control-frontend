<script setup lang="ts">
import { computed } from 'vue'
import { CalendarDays, Repeat2 } from 'lucide-vue-next'
import { ChoiceSheet } from '@/components/shared'
import { formatDate } from '@/utils/date'
import type { CalendarEditScope } from '@/types/calendar'

/** A repeating event is about to change or be deleted: only this day, or every day? */
const props = defineProps<{
  open: boolean
  mode: 'edit' | 'delete'
  /** YYYY-MM-DD of the day the user opened */
  date: string
  busy?: boolean
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  choose: [scope: CalendarEditScope]
}>()

const day = computed(() => formatDate(props.date, { weekday: 'long', day: 'numeric', month: 'long' }))

const options = computed(() => [
  {
    id: 'occurrence' as const,
    icon: CalendarDays,
    label: 'Só este dia',
    detail: props.mode === 'edit' ? `Muda ${day.value}. Os outros continuam iguais.` : `Exclui ${day.value}. Os outros continuam.`,
  },
  {
    id: 'series' as const,
    icon: Repeat2,
    label: 'Toda a série',
    detail:
      props.mode === 'edit'
        ? 'Muda todos os dias, inclusive os que já passaram.'
        : 'Exclui todos os dias, inclusive os que já passaram.',
  },
])

const note = computed(() =>
  props.mode === 'delete'
    ? 'Para parar daqui para a frente e manter o que passou, edite o evento e escolha uma data em "Termina".'
    : undefined,
)
</script>

<template>
  <ChoiceSheet
    :open="open"
    :title="mode === 'edit' ? 'O que você quer mudar?' : 'O que você quer excluir?'"
    description="Este evento se repete."
    :options="options"
    :destructive="mode === 'delete'"
    :busy="busy"
    :note="note"
    @update:open="emit('update:open', $event)"
    @choose="emit('choose', $event)"
  />
</template>
