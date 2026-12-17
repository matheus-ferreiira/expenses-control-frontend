<script setup lang="ts">
import { computed } from 'vue'
import { CalendarDays, ChevronRight, Repeat2 } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@ui/sheet'
import { formatDate } from '@/utils/date'
import type { CalendarEditScope } from '@/types/calendar'

/** A repeating event is about to change or be deleted: only this day, or every day? Tapping an option applies it. */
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
    scope: 'occurrence' as const,
    icon: CalendarDays,
    label: 'Só este dia',
    detail: props.mode === 'edit' ? `Muda ${day.value}. Os outros continuam iguais.` : `Exclui ${day.value}. Os outros continuam.`,
  },
  {
    scope: 'series' as const,
    icon: Repeat2,
    label: 'Toda a série',
    detail:
      props.mode === 'edit'
        ? 'Muda todos os dias, inclusive os que já passaram.'
        : 'Exclui todos os dias, inclusive os que já passaram.',
  },
])
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent side="bottom" class="rounded-t-2xl bg-card p-0 max-w-lg mx-auto [&>button]:hidden">
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border" />
      <SheetHeader class="text-left px-5 pt-3">
        <SheetTitle class="text-[15px]">{{ mode === 'edit' ? 'O que você quer mudar?' : 'O que você quer excluir?' }}</SheetTitle>
        <SheetDescription class="text-[12px]">Este evento se repete.</SheetDescription>
      </SheetHeader>

      <div class="px-5 pt-4 pb-6 space-y-2">
        <button
          v-for="option in options"
          :key="option.scope"
          type="button"
          class="w-full flex items-center gap-3 rounded-lg bg-muted px-3 py-3 text-left hover:opacity-80 transition-opacity disabled:opacity-40"
          :disabled="busy"
          @click="emit('choose', option.scope)"
        >
          <component
            :is="option.icon"
            :size="16"
            class="shrink-0"
            :class="mode === 'delete' ? 'text-destructive' : 'text-primary'"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <span class="block text-[14px] font-medium text-foreground">{{ option.label }}</span>
            <span class="block text-[12px] text-muted-foreground">{{ option.detail }}</span>
          </span>
          <ChevronRight :size="14" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>

        <p v-if="mode === 'delete'" class="pt-1 text-[11px] text-muted-foreground leading-snug">
          Para parar daqui para a frente e manter o que passou, edite o evento e escolha uma data em "Termina".
        </p>

        <button
          type="button"
          class="w-full h-11 rounded-lg text-[14px] font-medium text-muted-foreground hover:text-foreground"
          @click="emit('update:open', false)"
        >
          Cancelar
        </button>
      </div>
    </SheetContent>
  </Sheet>
</template>
