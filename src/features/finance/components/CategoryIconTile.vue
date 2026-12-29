<script setup lang="ts">
/** Quadrado com o ícone da categoria na cor dela (fundo com alfa), como nas linhas da Visão Geral. */
import { computed } from 'vue'
import { findIcon } from '@/lib/icons'

const props = withDefaults(
  defineProps<{
    name: string | null
    color: string | null
    icon: string | null
    /** Lado em px do ícone */
    iconSize?: number
  }>(),
  { iconSize: 15 },
)

const tone = computed(() => props.color ?? '#888888')
const found = computed(() => (props.icon ? findIcon(props.icon) : null))
</script>

<template>
  <span class="size-8 rounded-lg grid place-items-center shrink-0" :style="{ background: tone + '26', color: tone }" aria-hidden="true">
    <component :is="found.component" v-if="found" :size="iconSize" :stroke-width="1.9" />
    <span v-else class="text-[12px] font-semibold">{{ name?.charAt(0) ?? '?' }}</span>
  </span>
</template>
