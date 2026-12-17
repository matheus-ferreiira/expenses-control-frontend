<script setup lang="ts">
import { ref, watch, computed, onBeforeUnmount } from 'vue'
import {
  Pin,
  Star,
  Archive,
  Trash2,
  Tag,
  ArchiveRestore,
  Plus,
  Loader2,
  FileText,
  ChevronLeft,
  Check,
} from 'lucide-vue-next'
import { ConfirmDialog } from '@/components/shared'
import { useNoteStore } from '@/stores/notes'
import { useToast } from '@/composables/useToast'
import { useNoteAutosave } from '@/features/notes/composables/useNoteAutosave'
import type { Note, NoteTag } from '@/types/notes'

const TAG_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6']

const props = defineProps<{
  note: Note | null
  allTags: NoteTag[]
}>()

const emit = defineEmits<{
  archived: [id: string]
  back: []
}>()

const store = useNoteStore()
const toast = useToast()
const title = ref('')
const content = ref('')
const tagPickerOpen = ref(false)
const newTagName = ref('')
const creatingTag = ref(false)
const confirmDeleteOpen = ref(false)
const busy = ref(false)

const autosave = useNoteAutosave()

// Reset the fields only when another note opens (not when the same note is refreshed by a
// save), so text typed while a save is in flight is never overwritten.
watch(
  () => props.note?.id,
  (id, previousId) => {
    if (previousId && id !== previousId) void autosave.flush()
    title.value = props.note?.title ?? ''
    content.value = props.note?.content ?? ''
    tagPickerOpen.value = false
    newTagName.value = ''
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  void autosave.flush()
})

function scheduleSave() {
  if (!props.note) return
  autosave.schedule(props.note.id, title.value, content.value)
}

function onTitleInput(event: Event) {
  title.value = (event.target as HTMLInputElement).value
  scheduleSave()
}

function onContentInput(event: Event) {
  content.value = (event.target as HTMLTextAreaElement).value
  scheduleSave()
}

const saveStatusLabel = computed(() => {
  if (autosave.status.value === 'saving') return 'Salvando…'
  if (autosave.status.value === 'saved') return 'Salvo'
  if (autosave.status.value === 'error') return 'Não salvou'
  return ''
})

const updatedLabel = computed(() =>
  props.note
    ? new Date(props.note.updated_at).toLocaleString('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '',
)

async function run(action: () => Promise<unknown>, failure: string) {
  if (busy.value) return
  busy.value = true
  try {
    await action()
  } catch {
    toast.error(failure)
  } finally {
    busy.value = false
  }
}

function togglePin() {
  const note = props.note
  if (!note) return
  void run(() => store.togglePin(note.id), 'Não foi possível fixar a nota')
}

function toggleFavorite() {
  const note = props.note
  if (!note) return
  void run(() => store.toggleFavorite(note.id), 'Não foi possível favoritar a nota')
}

function handleArchive() {
  const note = props.note
  if (!note) return
  void run(async () => {
    await autosave.flush()
    await store.archiveNote(note.id)
    toast.success('Nota arquivada')
    emit('archived', note.id)
  }, 'Não foi possível arquivar a nota')
}

function handleUnarchive() {
  const note = props.note
  if (!note) return
  void run(async () => {
    await store.unarchiveNote(note.id)
    toast.success('Nota de volta às notas')
  }, 'Não foi possível desarquivar a nota')
}

function handleDelete() {
  const note = props.note
  if (!note) return
  autosave.cancel()
  void run(async () => {
    await store.deleteNote(note.id)
    confirmDeleteOpen.value = false
    toast.success('Nota excluída')
  }, 'Não foi possível excluir a nota')
}

function hasTag(tagId: string) {
  return props.note?.tags.some((t) => t.id === tagId) ?? false
}

async function applyTag(tag: NoteTag) {
  const note = props.note
  if (!note) return
  const currentIds = note.tags.map((t) => t.id)
  const nextIds = currentIds.includes(tag.id)
    ? currentIds.filter((id) => id !== tag.id)
    : [...currentIds, tag.id]
  await store.updateNote(note.id, { tag_ids: nextIds })
}

function toggleTag(tag: NoteTag) {
  void run(() => applyTag(tag), 'Não foi possível mudar as tags')
}

function createAndApplyTag() {
  const name = newTagName.value.trim()
  if (!name || !props.note || creatingTag.value) return
  creatingTag.value = true
  void run(async () => {
    const color = TAG_COLORS[store.tags.length % TAG_COLORS.length]
    const tag = await store.createTag({ name, color })
    await applyTag(tag)
    newTagName.value = ''
  }, 'Não foi possível criar a tag').finally(() => {
    creatingTag.value = false
  })
}

const iconButton =
  'size-9 sm:size-8 grid place-items-center rounded-md transition-base disabled:opacity-40'
const idleIcon = 'text-muted-foreground hover:bg-muted hover:text-foreground'
</script>

<template>
  <!-- Empty state (desktop only: on the phone the editor is hidden without a note) -->
  <div
    v-if="!note"
    class="flex-1 flex flex-col items-center justify-center gap-3 h-full select-none text-center px-6"
  >
    <div class="size-12 rounded-2xl bg-muted grid place-items-center text-muted-foreground">
      <FileText :size="20" />
    </div>
    <p class="text-[13px] text-muted-foreground">Escolha uma nota ou crie uma nova</p>
  </div>

  <!-- Editor -->
  <div v-else class="flex flex-col h-full min-h-0">
    <!-- Toolbar -->
    <div class="flex items-center justify-between gap-2 px-2 sm:px-6 py-1.5 border-b border-border shrink-0">
      <div class="flex items-center gap-0.5">
        <!-- Back to the list (phone) -->
        <button
          type="button"
          class="sm:hidden flex items-center gap-0.5 min-h-[44px] pr-2 text-[14px] font-medium text-primary"
          @click="emit('back')"
        >
          <ChevronLeft :size="20" />
          Notas
        </button>

        <button
          type="button"
          :class="[iconButton, note.is_pinned ? 'bg-primary/15 text-primary' : idleIcon]"
          :aria-pressed="note.is_pinned"
          :aria-label="note.is_pinned ? 'Desafixar' : 'Fixar'"
          :title="note.is_pinned ? 'Desafixar' : 'Fixar'"
          :disabled="busy"
          @click="togglePin"
        >
          <Pin :size="14" />
        </button>

        <button
          type="button"
          :class="[iconButton, note.is_favorite ? 'text-warning hover:bg-muted' : idleIcon]"
          :aria-pressed="note.is_favorite"
          :aria-label="note.is_favorite ? 'Tirar dos favoritos' : 'Favoritar'"
          :title="note.is_favorite ? 'Tirar dos favoritos' : 'Favoritar'"
          :disabled="busy"
          @click="toggleFavorite"
        >
          <Star :size="14" :fill="note.is_favorite ? 'currentColor' : 'none'" />
        </button>

        <!-- Tag picker -->
        <div class="relative">
          <button
            type="button"
            :class="[iconButton, tagPickerOpen ? 'bg-muted text-foreground' : idleIcon]"
            :aria-expanded="tagPickerOpen"
            aria-label="Tags da nota"
            title="Tags da nota"
            @click="tagPickerOpen = !tagPickerOpen"
          >
            <Tag :size="14" />
          </button>

          <template v-if="tagPickerOpen">
            <!-- Click outside closes -->
            <div class="fixed inset-0 z-20" aria-hidden="true" @click="tagPickerOpen = false" />
            <div class="absolute left-0 top-full mt-1 w-56 rounded-lg bg-card z-30 py-1">
              <p v-if="allTags.length === 0" class="px-3 py-2 text-[12px] text-muted-foreground">
                Nenhuma tag ainda
              </p>
              <button
                v-for="tag in allTags"
                :key="tag.id"
                type="button"
                class="flex items-center justify-between gap-2 w-full px-3 h-10 sm:h-8 text-left text-[13px] sm:text-[12px] transition-base hover:bg-muted disabled:opacity-40"
                :class="hasTag(tag.id) ? 'text-foreground' : 'text-muted-foreground'"
                :aria-pressed="hasTag(tag.id)"
                :disabled="busy"
                @click="toggleTag(tag)"
              >
                <span class="flex items-center gap-2 min-w-0">
                  <span class="size-2 rounded-full shrink-0" :style="{ background: tag.color }" />
                  <span class="truncate">{{ tag.name }}</span>
                </span>
                <Check v-if="hasTag(tag.id)" :size="13" class="text-primary shrink-0" />
              </button>

              <div class="border-t border-border mt-1 pt-1">
                <div class="flex items-center gap-1.5 px-3 py-1">
                  <input
                    v-model="newTagName"
                    type="text"
                    placeholder="Nova tag…"
                    aria-label="Nome da nova tag"
                    class="flex-1 min-w-0 bg-transparent outline-none text-[16px] sm:text-[12px] text-foreground placeholder:text-muted-foreground"
                    @keydown.enter.prevent="createAndApplyTag"
                    @keydown.stop
                  />
                  <button
                    type="button"
                    class="size-8 sm:size-6 grid place-items-center rounded-md transition-base disabled:opacity-40"
                    :class="newTagName.trim() ? 'text-primary hover:bg-muted' : 'text-muted-foreground'"
                    :disabled="!newTagName.trim() || creatingTag"
                    aria-label="Criar tag"
                    @click.stop="createAndApplyTag"
                  >
                    <Plus :size="13" />
                  </button>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>

      <div class="flex items-center gap-0.5">
        <button
          v-if="!note.is_archived"
          type="button"
          :class="[iconButton, idleIcon]"
          aria-label="Arquivar"
          title="Arquivar"
          :disabled="busy"
          @click="handleArchive"
        >
          <Archive :size="14" />
        </button>
        <button
          v-else
          type="button"
          :class="[iconButton, idleIcon]"
          aria-label="Desarquivar"
          title="Desarquivar"
          :disabled="busy"
          @click="handleUnarchive"
        >
          <ArchiveRestore :size="14" />
        </button>

        <button
          type="button"
          :class="[iconButton, 'text-muted-foreground hover:bg-muted hover:text-destructive']"
          aria-label="Excluir"
          title="Excluir"
          :disabled="busy"
          @click="confirmDeleteOpen = true"
        >
          <Trash2 :size="14" />
        </button>
      </div>
    </div>

    <!-- Archived notice -->
    <p
      v-if="note.is_archived"
      class="mx-4 sm:mx-7 mt-3 rounded-md bg-muted px-3 py-2 text-[12px] text-muted-foreground shrink-0"
    >
      Nota arquivada. Desarquive para ela voltar à lista.
    </p>

    <!-- Title -->
    <div class="px-4 sm:px-7 pt-4 sm:pt-6 pb-2 shrink-0">
      <input
        :value="title"
        type="text"
        placeholder="Sem título"
        aria-label="Título da nota"
        maxlength="500"
        class="w-full bg-transparent outline-none text-[22px] font-semibold text-foreground placeholder:text-muted-foreground leading-tight"
        @input="onTitleInput"
      />
    </div>

    <!-- Tags -->
    <div v-if="note.tags.length > 0" class="px-4 sm:px-7 pb-2 flex flex-wrap gap-1.5 shrink-0">
      <span
        v-for="tag in note.tags"
        :key="tag.id"
        class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground"
      >
        <span class="size-1.5 rounded-full" :style="{ background: tag.color }" />
        {{ tag.name }}
      </span>
    </div>

    <!-- Content (16px on the phone so iOS does not zoom on focus) -->
    <div class="flex-1 min-h-0 px-4 sm:px-7 pb-4 sm:pb-10">
      <textarea
        :value="content"
        placeholder="Escreva algo…"
        aria-label="Texto da nota"
        class="w-full h-full resize-none bg-transparent outline-none text-[16px] sm:text-[14px] leading-[1.75] text-foreground placeholder:text-muted-foreground font-[inherit]"
        @input="onContentInput"
      />
    </div>

    <!-- Footer: last edit + save status -->
    <div class="flex items-center justify-between px-4 sm:px-7 py-2 border-t border-border shrink-0 text-[11px] text-muted-foreground">
      <span class="tabular-nums">Editada {{ updatedLabel }}</span>
      <span
        class="flex items-center gap-1 transition-base"
        :class="[
          saveStatusLabel ? 'opacity-100' : 'opacity-0',
          autosave.status.value === 'error' ? 'text-destructive' : '',
        ]"
        aria-live="polite"
      >
        <Loader2 v-if="autosave.status.value === 'saving'" :size="10" class="animate-spin" />
        {{ saveStatusLabel || '·' }}
      </span>
    </div>

    <ConfirmDialog
      v-model:open="confirmDeleteOpen"
      title="Excluir nota?"
      description="Ela some de vez. Para só tirar da lista, arquive."
      confirm-label="Excluir"
      variant="destructive"
      :loading="busy"
      @confirm="handleDelete"
    />
  </div>
</template>
