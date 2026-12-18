<script lang="ts">
import type { Component } from 'vue'

export interface FieldRow<Id extends string = string> {
  id: Id
  icon: Component
  label: string
  value: string
  /** Classe de cor do valor */
  tone: string
}
</script>

<script setup lang="ts" generic="Id extends string">
import { ChevronDown } from 'lucide-vue-next'

/**
 * Item com muitos campos: uma linha por campo (ícone, nome, valor), que abre o editor ali mesmo, uma por
 * vez. O slot recebe o `id` da linha aberta. Exemplos: TaskFieldsCard, HabitFieldsCard.
 */
defineProps<{ rows: FieldRow<Id>[] }>()

defineSlots<{ default(props: { id: Id }): unknown }>()

const openField = defineModel<Id | null>('openField', { default: null })
</script>

<template>
  <div class="rounded-lg bg-card divide-y divide-border overflow-hidden">
    <div v-for="row in rows" :key="row.id">
      <button
        type="button"
        class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        :aria-expanded="openField === row.id"
        @click="openField = openField === row.id ? null : row.id"
      >
        <component :is="row.icon" :size="15" class="shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="shrink-0 text-[13px] text-muted-foreground">{{ row.label }}</span>
        <span class="min-w-0 flex-1 truncate text-right text-[13px] font-medium" :class="row.tone">
          {{ row.value }}
        </span>
        <ChevronDown
          :size="14"
          class="shrink-0 text-muted-foreground transition-transform"
          :class="openField === row.id && 'rotate-180'"
          aria-hidden="true"
        />
      </button>

      <div v-if="openField === row.id" class="px-4 pt-1 pb-4">
        <slot :id="row.id" />
      </div>
    </div>
  </div>
</template>
