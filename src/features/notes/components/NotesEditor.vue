<script setup lang="ts">
import { ref, watch, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  Pin,
  Star,
  Archive,
  Trash2,
  Tag,
  ArchiveRestore,
  Loader2,
  FileText,
  ChevronLeft,
  Check,
} from 'lucide-vue-next'
import { ConfirmDialog } from '@/components/shared'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@ui/sheet'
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
const tagSheetOpen = ref(false)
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
    tagSheetOpen.value = false
    newTagName.value = ''
  },
  { immediate: true },
)

// Leaving the app (switching apps on the phone, closing the tab) saves what was typed
// in the last moments instead of waiting for the debounce.
function onHidden() {
  if (document.visibilityState === 'hidden') void autosave.flush()
}
function onPageHide() {
  void autosave.flush()
}

onMounted(() => {
  document.addEventListener('visibilitychange', onHidden)
  window.addEventListener('pagehide', onPageHide)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onHidden)
  window.removeEventListener('pagehide', onPageHide)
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
  // Typing a tag that already exists uses it instead of creating a twin
  const existing = store.tags.find((t) => t.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))
  if (existing) {
    newTagName.value = ''
    if (!hasTag(existing.id)) toggleTag(existing)
    return
  }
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

// 44px on the phone (touch), 32px from md (mouse)
const iconButton =
  'size-[44px] md:size-8 grid place-items-center rounded-md transition-base disabled:opacity-40'
const iconSize = 'size-[18px] md:size-3.5'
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
    <div class="flex items-center justify-between gap-1 px-1 md:px-6 py-1 md:py-1.5 border-b border-border shrink-0">
      <div class="flex items-center gap-0.5 min-w-0">
        <!-- Back to the list (phone) -->
        <button
          type="button"
          class="md:hidden flex items-center gap-0.5 min-h-[44px] pl-1 pr-2 text-[14px] font-medium text-primary"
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
          <Pin :class="iconSize" />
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
          <Star :class="iconSize" :fill="note.is_favorite ? 'currentColor' : 'none'" />
        </button>

        <button
          type="button"
          :class="[iconButton, tagSheetOpen ? 'bg-muted text-foreground' : idleIcon]"
          aria-haspopup="dialog"
          aria-label="Tags da nota"
          title="Tags da nota"
          @click="tagSheetOpen = true"
        >
          <Tag :class="iconSize" />
        </button>
      </div>

      <div class="flex items-center gap-0.5 shrink-0">
        <button
          v-if="!note.is_archived"
          type="button"
          :class="[iconButton, idleIcon]"
          aria-label="Arquivar"
          title="Arquivar"
          :disabled="busy"
          @click="handleArchive"
        >
          <Archive :class="iconSize" />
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
          <ArchiveRestore :class="iconSize" />
        </button>

        <button
          type="button"
          :class="[iconButton, 'text-muted-foreground hover:bg-muted hover:text-destructive']"
          aria-label="Excluir"
          title="Excluir"
          :disabled="busy"
          @click="confirmDeleteOpen = true"
        >
          <Trash2 :class="iconSize" />
        </button>
      </div>
    </div>

    <!-- Archived notice -->
    <p
      v-if="note.is_archived"
      class="mx-4 md:mx-7 mt-3 rounded-md bg-muted px-3 py-2 text-[12px] text-muted-foreground shrink-0"
    >
      Nota arquivada. Desarquive para ela voltar à lista.
    </p>

    <!-- Title -->
    <div class="px-4 md:px-7 pt-4 md:pt-6 pb-2 shrink-0">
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
    <div v-if="note.tags.length > 0" class="px-4 md:px-7 pb-2 flex flex-wrap gap-1.5 shrink-0">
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
    <div class="flex-1 min-h-0 px-4 md:px-7 pb-4 md:pb-10">
      <textarea
        :value="content"
        placeholder="Escreva algo…"
        aria-label="Texto da nota"
        class="w-full h-full resize-none bg-transparent outline-none text-[16px] md:text-[14px] leading-[1.75] text-foreground placeholder:text-muted-foreground font-[inherit]"
        @input="onContentInput"
      />
    </div>

    <!-- Footer: last edit + save status -->
    <div class="flex items-center justify-between px-4 md:px-7 py-2 border-t border-border shrink-0 text-[11px] text-muted-foreground">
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

    <!-- Tags: pills that apply on tap + a field to create one -->
    <Sheet v-model:open="tagSheetOpen">
      <SheetContent side="bottom" class="rounded-t-2xl p-0 max-w-lg mx-auto max-h-[85vh] overflow-y-auto">
        <div class="mx-auto mt-3 h-1 w-10 rounded-full bg-border" />
        <SheetHeader class="text-left px-5 pt-3">
          <SheetTitle class="text-[15px]">Tags da nota</SheetTitle>
          <SheetDescription class="text-[12px]">Toque para pôr ou tirar. Muda na hora.</SheetDescription>
        </SheetHeader>
        <div class="px-5 pb-6 mt-4 space-y-5">
          <div v-if="allTags.length > 0" class="flex flex-wrap gap-2">
            <button
              v-for="tag in allTags"
              :key="tag.id"
              type="button"
              class="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-medium transition-base disabled:opacity-40"
              :class="hasTag(tag.id) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'"
              :aria-pressed="hasTag(tag.id)"
              :disabled="busy"
              @click="toggleTag(tag)"
            >
              <Check v-if="hasTag(tag.id)" :size="13" class="shrink-0" />
              <span v-else class="size-2 rounded-full shrink-0" :style="{ background: tag.color }" />
              {{ tag.name }}
            </button>
          </div>
          <p v-else class="text-[13px] text-muted-foreground">Nenhuma tag ainda. Crie a primeira abaixo.</p>

          <form class="flex gap-2" @submit.prevent="createAndApplyTag">
            <input
              v-model="newTagName"
              type="text"
              placeholder="Nova tag"
              aria-label="Nome da nova tag"
              maxlength="100"
              class="flex-1 min-w-0 h-11 rounded-lg bg-muted px-3 outline-none text-[16px] md:text-[14px] text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
            />
            <button
              type="submit"
              class="h-11 px-4 rounded-lg text-[14px] font-medium bg-primary text-primary-foreground hover:brightness-110 disabled:opacity-40"
              :disabled="!newTagName.trim() || creatingTag || busy"
            >
              Criar
            </button>
          </form>
        </div>
      </SheetContent>
    </Sheet>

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
