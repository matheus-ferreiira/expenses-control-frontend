<script setup lang="ts">
import { computed } from 'vue'
import { Pin, Star } from 'lucide-vue-next'
import type { Note } from '@/types/notes'

const props = defineProps<{
  note: Note
  active: boolean
}>()

const emit = defineEmits<{
  select: [note: Note]
}>()

const preview = computed(() => {
  if (!props.note.content) return ''
  return props.note.content.replace(/\s+/g, ' ').trim().slice(0, 120)
})

const timeLabel = computed(() => {
  const d = new Date(props.note.updated_at)
  const diff = Date.now() - d.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'agora'
  if (mins < 60) return `${mins}min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
})
</script>

<template>
  <button
    type="button"
    class="w-full text-left px-4 md:px-3 py-3 md:py-2.5 border-l-2 transition-base"
    :class="active ? 'bg-muted border-primary' : 'border-transparent hover:bg-muted/50'"
    :aria-current="active ? 'true' : undefined"
    @click="emit('select', note)"
  >
    <!-- Title + indicators + time -->
    <div class="flex items-start justify-between gap-2 mb-0.5">
      <span
        class="text-[14px] md:text-[13px] leading-snug truncate text-foreground"
        :class="active ? 'font-semibold' : 'font-medium'"
      >
        {{ note.title || 'Sem título' }}
      </span>
      <div class="flex items-center gap-1 shrink-0 mt-px text-muted-foreground">
        <Pin v-if="note.is_pinned" :size="11" aria-label="Fixada" />
        <Star v-if="note.is_favorite" :size="11" class="text-warning" fill="currentColor" aria-label="Favorita" />
        <span class="text-[11px] tabular-nums">{{ timeLabel }}</span>
      </div>
    </div>

    <!-- Preview -->
    <p class="text-[12px] text-muted-foreground leading-snug line-clamp-2" :class="{ italic: !preview }">
      {{ preview || 'Sem conteúdo' }}
    </p>

    <!-- Tags -->
    <div v-if="note.tags.length > 0" class="flex flex-wrap gap-1 mt-1.5">
      <span
        v-for="tag in note.tags.slice(0, 3)"
        :key="tag.id"
        class="inline-flex items-center gap-1 text-[10px] px-1.5 py-px rounded-full text-muted-foreground"
        :class="active ? 'bg-card' : 'bg-muted'"
      >
        <span class="size-1.5 rounded-full" :style="{ background: tag.color }" />
        {{ tag.name }}
      </span>
      <span v-if="note.tags.length > 3" class="text-[10px] text-muted-foreground">
        +{{ note.tags.length - 3 }}
      </span>
    </div>
  </button>
</template>
