<script setup lang="ts">
import { Check, Loader2 } from 'lucide-vue-next'

/** Round tick for a task or habit row; the 32px button keeps a comfortable touch target. */
defineProps<{
  done: boolean
  busy?: boolean
  /** Accessible name, e.g. "Concluir Dentista" */
  label: string
}>()

const emit = defineEmits<{
  toggle: []
}>()
</script>

<template>
  <button
    type="button"
    class="size-8 -m-1.5 shrink-0 grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-40"
    :aria-label="label"
    :aria-pressed="done"
    :disabled="busy"
    @click="emit('toggle')"
  >
    <span
      class="size-[18px] rounded-full border grid place-items-center transition-colors"
      :class="done ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground hover:bg-muted'"
    >
      <Loader2 v-if="busy" :size="10" class="animate-spin" aria-hidden="true" />
      <Check v-else-if="done" :size="11" :stroke-width="3" aria-hidden="true" />
    </span>
  </button>
</template>
