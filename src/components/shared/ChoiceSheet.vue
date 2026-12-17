<script setup lang="ts" generic="Id extends string">
import type { Component } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@ui/sheet'

/**
 * Grey bottom sheet with one choice to make ("Só este dia" or "Toda a série"). Tapping an option
 * applies it: there is no second button to confirm.
 */
defineProps<{
  open: boolean
  title: string
  description?: string
  options: { id: Id; icon: Component; label: string; detail: string }[]
  /** The choice deletes something: red icons */
  destructive?: boolean
  busy?: boolean
  /** Small note under the options */
  note?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  choose: [id: Id]
}>()
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent side="bottom" class="rounded-t-2xl bg-card p-0 max-w-lg mx-auto [&>button]:hidden">
      <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border" />
      <SheetHeader class="text-left px-5 pt-3">
        <SheetTitle class="text-[15px]">{{ title }}</SheetTitle>
        <SheetDescription :class="description ? 'text-[12px]' : 'sr-only'">{{ description ?? title }}</SheetDescription>
      </SheetHeader>

      <div class="px-5 pt-4 pb-6 space-y-2">
        <button
          v-for="option in options"
          :key="option.id"
          type="button"
          class="w-full flex items-center gap-3 rounded-lg bg-muted px-3 py-3 text-left hover:opacity-80 transition-opacity disabled:opacity-40"
          :disabled="busy"
          @click="emit('choose', option.id)"
        >
          <component
            :is="option.icon"
            :size="16"
            class="shrink-0"
            :class="destructive ? 'text-destructive' : 'text-primary'"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <span class="block text-[14px] font-medium text-foreground">{{ option.label }}</span>
            <span class="block text-[12px] text-muted-foreground">{{ option.detail }}</span>
          </span>
          <ChevronRight :size="14" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>

        <p v-if="note" class="pt-1 text-[11px] text-muted-foreground leading-snug">{{ note }}</p>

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
