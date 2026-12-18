<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'

/** Liga e desliga (Configurações). Quem usa decide o que salvar no `update:modelValue`. */
defineProps<{
  /** Lido pelo leitor de tela */
  label: string
  busy?: boolean
  disabled?: boolean
}>()

const on = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="on"
    :aria-label="label"
    class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed"
    :class="[on ? 'bg-primary' : 'bg-muted', disabled && !busy && 'opacity-40']"
    :disabled="busy || disabled"
    @click="on = !on"
  >
    <span
      class="inline-block size-4 rounded-full bg-background transition-transform"
      :class="on ? 'translate-x-6' : 'translate-x-1'"
    />
    <Loader2 v-if="busy" :size="10" class="absolute right-1 animate-spin text-background" />
  </button>
</template>
