<script setup lang="ts">
import { computed } from 'vue'
import { Star, Pin, Archive, Inbox } from 'lucide-vue-next'
import { useNoteStore } from '@/stores/notes'
import type { NoteTag, NoteViewId } from '@/types/notes'

const props = defineProps<{
  selectedView: NoteViewId
  tags: NoteTag[]
}>()

const emit = defineEmits<{
  'update:selectedView': [view: NoteViewId]
}>()

const store = useNoteStore()

// Numbers come from the server (meta.counts of GET /notes), not from the loaded page.
const views = computed(() => {
  const c = store.counts
  return [
    { id: 'all' as NoteViewId, label: 'Todas', icon: Inbox, count: c?.all ?? 0 },
    { id: 'favorites' as NoteViewId, label: 'Favoritas', icon: Star, count: c?.favorites ?? 0 },
    { id: 'pinned' as NoteViewId, label: 'Fixadas', icon: Pin, count: c?.pinned ?? 0 },
    { id: 'archived' as NoteViewId, label: 'Arquivadas', icon: Archive, count: c?.archived ?? 0 },
  ]
})

function tagCount(tagId: string): number {
  return store.counts?.tags[tagId] ?? 0
}

function isActive(id: NoteViewId) {
  return props.selectedView === id
}

function rowClass(id: NoteViewId) {
  return isActive(id)
    ? 'bg-primary/15 text-primary font-semibold'
    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
}
</script>

<template>
  <nav class="flex flex-col h-full overflow-y-auto px-2 py-3" aria-label="Filtrar notas">
    <button
      v-for="view in views"
      :key="view.id"
      type="button"
      class="flex items-center gap-2 w-full h-11 xl:h-8 px-2.5 rounded-md mb-px text-left text-[14px] xl:text-[12.5px] transition-base"
      :class="rowClass(view.id)"
      :aria-pressed="isActive(view.id)"
      @click="emit('update:selectedView', view.id)"
    >
      <component :is="view.icon" :size="14" class="shrink-0" />
      <span class="flex-1 truncate">{{ view.label }}</span>
      <span v-if="view.count > 0" class="text-[11px] tabular-nums shrink-0">
        {{ view.count }}
      </span>
    </button>

    <p class="mt-4 mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground select-none">
      Tags
    </p>

    <template v-if="tags.length > 0">
      <button
        v-for="tag in tags"
        :key="tag.id"
        type="button"
        class="flex items-center gap-2 w-full h-11 xl:h-8 px-2.5 rounded-md mb-px text-left text-[14px] xl:text-[12.5px] transition-base"
        :class="rowClass(`tag:${tag.id}`)"
        :aria-pressed="isActive(`tag:${tag.id}`)"
        @click="emit('update:selectedView', `tag:${tag.id}`)"
      >
        <span class="size-2 rounded-full shrink-0" :style="{ background: tag.color }" />
        <span class="flex-1 truncate">{{ tag.name }}</span>
        <span v-if="tagCount(tag.id) > 0" class="text-[11px] tabular-nums shrink-0">
          {{ tagCount(tag.id) }}
        </span>
      </button>
    </template>
    <p v-else class="px-2.5 py-1 text-[12px] text-muted-foreground">
      Sem tags ainda. Crie dentro de uma nota.
    </p>
  </nav>
</template>
